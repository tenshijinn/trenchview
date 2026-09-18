# AI platform connection popup

## Goal
Add a compact **Connect AI** control to the `/app` header, styled as part of TrenchingView rather than copied from World. It will rotate through the icons of the AI platforms TrenchingView currently supports: Claude and ChatGPT.

## Experience

### Header button
- Place the control beside the theme and account controls.
- Keep a stable button width so the header does not shift as icons rotate.
- Crossfade between Claude and ChatGPT marks at a calm interval; stop the animation when reduced motion is enabled.
- Use TrenchingView’s existing dark/light semantic colors, border weight, type, and purple accent.

### Popup
- Open a responsive, scrollable dialog with the supplied purple trading image as its full-width top banner.
- Show Claude and ChatGPT as tabs, plus a small generic MCP option for compatible clients rather than claiming support for platforms without a verified custom-connector flow.
- Explain the member capabilities clearly: inspect top gainers, compare token pairs, check membership, and list/create/delete alerts.
- For members, show platform-specific numbered setup steps, a copyable TrenchingView connection address, and an official settings link only where a reliable link exists.
- Include clear copied, loading, close, and keyboard-focus states. Keep the dialog within the viewport on mobile and desktop.

### Non-member version
- Let anyone open the popup so the feature markets itself.
- Show the banner, a short explanation, supported-platform icons, and a compact preview of what the assistant can do.
- Do not expose the setup steps or copyable connection address.
- End with one clear **Unlock AI connections — $15/month** action leading to the existing one-page pricing flow.
- Signed-out visitors and signed-in non-members use this same simple upgrade experience; the pricing page handles sign-in and payment.

## Membership enforcement
- Continue using the existing server-side member checks on every AI tool.
- Also check membership on the connection approval screen, so a non-member cannot approve a connection by manually finding the endpoint.
- Preserve the existing owner-account full-access exception.
- Show a concise upgrade state instead of an approval button when the account is not eligible.

## Assets and supported platforms
- Store the supplied banner through the project’s hosted asset flow and render it only inside this popup.
- Use recognizable monochrome Claude and ChatGPT marks that inherit TrenchingView theme colors.
- Keep the platform list in one small configuration object so newly verified MCP-compatible assistants can be added later without rebuilding the dialog.
- Do not advertise Grok or another consumer AI app unless it has a verified remote custom-MCP connection flow at implementation time.

## Validation
- Verify the rotating button and popup in dark/light modes and mobile/desktop widths.
- Verify the free state has no usable connection details and its upgrade action reaches Pricing.
- Verify a member can switch tabs, copy the address, and reach the correct setup destination.
- Verify a non-member is blocked on the OAuth approval screen, while a member and the owner account can approve.
- Run the project checks and confirm the existing chart, account menu, and theme control still work without overlap.
