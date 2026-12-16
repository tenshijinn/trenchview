CREATE TABLE public.comp_invites (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  access_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.comp_invites TO service_role;
ALTER TABLE public.comp_invites ENABLE ROW LEVEL SECURITY;

INSERT INTO public.comp_invites (email, access_until) VALUES
  ('batsthecommander@gmail.com', '2027-12-16 23:59:59+00'),
  ('tinayestrategy@gmail.com', '2027-12-16 23:59:59+00'),
  ('mattysmillions@gmail.com', '2027-12-16 23:59:59+00'),
  ('tenshijinn@gmail.com', '2027-12-16 23:59:59+00'),
  ('thomasarthmann06@gmail.com', '2027-12-16 23:59:59+00'),
  ('aobinali@gmail.com', '2027-12-16 23:59:59+00');

-- Gives an invited email its complimentary membership (once). Returns true when a row was added.
CREATE OR REPLACE FUNCTION public.claim_comp_invite(_user_id uuid, _email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _until timestamptz;
BEGIN
  IF _user_id IS NULL OR _email IS NULL THEN RETURN false; END IF;
  SELECT access_until INTO _until FROM public.comp_invites WHERE email = lower(btrim(_email));
  IF _until IS NULL OR _until <= now() THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = _user_id AND source = 'comp') THEN
    RETURN false;
  END IF;
  INSERT INTO public.subscriptions (user_id, source, status, current_period_end, environment)
  VALUES (_user_id, 'comp', 'active', _until, 'live');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_comp_invite(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_comp_invite(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_comp_invite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL THEN
    BEGIN
      PERFORM public.claim_comp_invite(NEW.id, NEW.email);
    EXCEPTION WHEN OTHERS THEN
      NULL; -- never block sign-in
    END;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_comp_invite() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER comp_invite_on_confirmed_user
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_comp_invite();