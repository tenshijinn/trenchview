import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { type StripeEnv, createStripeClient, verifyWebhook } from "@/lib/stripe.server";

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
    );
  }
  return _supabase as any;
}

function periodEndOf(subscription: any): string {
  const item = subscription.items?.data?.[0];
  const end = item?.current_period_end ?? subscription.current_period_end;
  return end ? new Date(end * 1000).toISOString() : new Date().toISOString();
}

async function resolveUserId(subscription: any, env: StripeEnv): Promise<string | null> {
  const direct = subscription.metadata?.userId;
  if (direct) return direct;
  // Fall back to the customer record, which also carries userId metadata.
  const customerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
  if (!customerId) return null;
  try {
    const stripe = createStripeClient(env);
    const customer = (await stripe.customers.retrieve(customerId)) as any;
    return customer?.metadata?.userId ?? null;
  } catch {
    return null;
  }
}

async function upsertSubscription(subscription: any, env: StripeEnv) {
  const userId = await resolveUserId(subscription, env);
  if (!userId) {
    console.error("No userId for subscription", subscription.id);
    return;
  }
  await getSupabase()
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        source: "card",
        status: subscription.status === "canceled" ? "canceled" : subscription.status,
        current_period_end: periodEndOf(subscription),
        provider_customer_id:
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id,
        provider_subscription_id: subscription.id,
        environment: env,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "provider_subscription_id" },
    );
}

async function cancelSubscription(subscription: any, env: StripeEnv) {
  await getSupabase()
    .from("subscriptions")
    .update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("provider_subscription_id", subscription.id)
    .eq("environment", env);
}

/** Loads a subscription from Stripe by id and writes the latest state. */
async function syncSubscriptionById(id: string | null | undefined, env: StripeEnv) {
  if (!id) return;
  const stripe = createStripeClient(env);
  const subscription = await stripe.subscriptions.retrieve(id);
  await upsertSubscription(subscription as any, env);
}

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = (await verifyWebhook(req, env)) as { id?: string; type: string; data: { object: any } };

  // Ignore repeat deliveries of an event we already processed.
  if (event.id) {
    const { error } = await getSupabase()
      .from("payment_events")
      .insert({ id: event.id, type: event.type, environment: env });
    if (error) return;
  }

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
      await upsertSubscription(event.data.object, env);
      break;
    case "customer.subscription.deleted":
      await cancelSubscription(event.data.object, env);
      break;
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.payment_status !== "unpaid") {
        await syncSubscriptionById(
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id,
          env,
        );
      }
      break;
    }
    case "checkout.session.async_payment_succeeded":
      await syncSubscriptionById(
        typeof event.data.object.subscription === "string"
          ? event.data.object.subscription
          : event.data.object.subscription?.id,
        env,
      );
      break;
    case "invoice.paid":
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const subId =
        (typeof invoice.subscription === "string" ? invoice.subscription : null) ??
        invoice.parent?.subscription_details?.subscription ??
        invoice.lines?.data?.[0]?.parent?.subscription_item_details?.subscription ??
        null;
      await syncSubscriptionById(typeof subId === "string" ? subId : null, env);
      break;
    }
    default:
      console.log("Unhandled event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        try {
          await handleWebhook(request, rawEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
