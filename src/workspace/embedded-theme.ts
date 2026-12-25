import { actionGradient, color, tones, typeSize } from './theme';

const mobileWorkspace = 'html[data-shivkara-native]';
const lightWorkspace = mobileWorkspace + ':not([data-theme="midnight"])';
const gradientStops = actionGradient.colors.map((stop, index) => `${stop} ${actionGradient.locations[index] * 100}%`).join(', ');
const sheenStops = actionGradient.sheen.map((stop, index) => `${stop} ${actionGradient.sheenLocations[index] * 100}%`).join(', ');
const edgeStops = actionGradient.edgeGlow.map((stop, index) => `${stop} ${actionGradient.edgeLocations[index] * 100}%`).join(', ');
const primaryAction = ':is(button, a, [role="button"]):is(.brand-action, .bg-primary, .btn-primary, .workspace-page-action-primary, .mobile-post-primary, form button[type="submit"].bg-gradient-to-r)';

export const embeddedPalette = `
  ${lightWorkspace} {
    --background: ${color.paper}; --foreground: ${color.ink};
    --card: ${color.white}; --card-foreground: ${color.ink};
    --popover: ${color.white}; --popover-foreground: ${color.ink};
    --primary: ${color.purple}; --primary-foreground: ${color.white};
    --secondary: ${color.sky}; --secondary-foreground: ${color.ink};
    --accent: ${tones.violet.surface}; --accent-foreground: ${tones.violet.ink};
    --muted: ${color.lavender}; --muted-foreground: ${color.muted};
    --border: ${color.border}; --input: ${tones.violet.border}; --ring: ${color.purple};
    --native-blue: ${tones.violet.fill}; --native-rose: ${tones.rose.fill};
    --native-yellow: ${tones.sun.fill}; --native-green: ${tones.sage.fill};
    --workspace-accent-ink: ${tones.violet.ink}; --workspace-soft-accent: ${tones.violet.surface};
    --workspace-hover: ${color.lavender}; --workspace-success: ${tones.sage.ink}; --workspace-danger: ${color.danger};
    --chart-1: ${color.purple}; --chart-2: #997FA8; --chart-3: #657D64; --chart-4: #9B8051;
    --funnel-1: ${color.night}; --funnel-2: ${color.purple}; --funnel-3: #8C719F; --funnel-4: #AD9BB8; --funnel-5: #C9B9D4;
  }
  ${lightWorkspace} .workspace-shared-header { background: var(--card); color: var(--foreground); border-color: var(--border); }
  ${lightWorkspace} .workspace-shared-header :is(.workspace-mobile-wordmark, .workspace-header-path) { color: var(--foreground); }
  ${lightWorkspace} .workspace-shared-header :is(.workspace-account-bell, .workspace-account-avatar) { background: var(--muted); color: var(--primary); }
  ${mobileWorkspace} ${primaryAction} {
    border-radius: 999px;
    color: ${color.white};
    background-image: linear-gradient(180deg, ${sheenStops}), linear-gradient(90deg, ${edgeStops}), linear-gradient(90deg, ${gradientStops});
  }
  ${mobileWorkspace} ${primaryAction}:is(:disabled, [aria-disabled="true"]) { opacity: .58; }
  ${lightWorkspace} .native-home-artwork { background: ${color.white}; border-radius: 20px; padding-inline: 12px; }
  ${mobileWorkspace} .workspace-main:has(:is(.mobile-home, .dashboard-desktop-entry)) > .workspace-shared-header,
  ${mobileWorkspace} .workspace-shared-header .workspace-header-picker,
  ${mobileWorkspace} .mobile-home :is(.home-title-actions, .native-home-shortcuts a[href="/agents"]) { display: none !important; }
  ${lightWorkspace} :is(.native-home-shortcuts a, [data-home-calendar], .message-mobile-header) { background: var(--card); }
  ${lightWorkspace} .polished-post-studio[data-mobile-post="true"] { --mobile-post-tint: var(--background); --mobile-post-border: var(--border); }
  ${lightWorkspace} :is(.email-mobile, .email-mobile-dialog, .message-mobile, .seo-mobile) { --email-tint: var(--background); --email-border: var(--border); }
  @media (max-width: 767px) {
    ${mobileWorkspace} body { font-family: var(--font-geist-sans, system-ui), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    ${lightWorkspace} :is(.email-mobile, .message-mobile, .seo-mobile, .polished-post-studio[data-mobile-post="true"]) {
      --email-tint: ${color.paper}; --email-border: ${color.border};
      --mobile-post-tint: ${color.paper}; --mobile-post-border: ${color.border};
      background: ${color.paper}; color: ${color.ink};
    }
    ${lightWorkspace} :is(.email-mobile-card, .email-mobile-section, .email-mobile-row, .message-mobile-preview, .mobile-post-detail-card, .mobile-post-details) {
      border-color: ${color.border}; border-radius: 17px; background: ${color.white};
    }
    ${mobileWorkspace} :is(.email-mobile-body, .email-mobile-dialog-body, .message-mobile .email-mobile-body, .seo-mobile .email-mobile-body) { gap: 12px; }
    ${mobileWorkspace} :is(.email-mobile-card, .mobile-post-detail-card) { padding: 14px; }
    ${mobileWorkspace} :is(.email-mobile, .email-mobile-dialog, .message-mobile, .seo-mobile, .polished-post-studio[data-mobile-post="true"]) :is(input:not([type="checkbox"], [type="radio"], [type="file"]), textarea, select) {
      min-height: 46px; border-radius: 12px; border-color: ${color.border}; background: ${color.white}; color: ${color.ink}; font-size: ${typeSize.field}px;
    }
    ${mobileWorkspace} :is(.email-mobile-card, .message-mobile, .seo-mobile, .mobile-post-details) :is(label, legend) { color: ${color.ink}; }
    ${mobileWorkspace} :is(.email-mobile-dialog, .message-mobile, .seo-mobile) :is(.message-mobile-chip, .seo-mobile-chip, .email-mobile-tag) { border-radius: 999px; }
    ${lightWorkspace} .email-mobile-dialog[data-slot="sheet-content"] { border-radius: 28px 28px 0 0; background: ${color.paper}; }
    ${mobileWorkspace} .workspace-main > .workspace-shared-header { min-height: 56px; padding-block: 4px; }
    ${mobileWorkspace} .workspace-shared-header .workspace-mobile-wordmark { font-size: 16px; }
    ${mobileWorkspace} .workspace-main > .app-content:has(:is(.email-mobile, .message-mobile-header, .seo-mobile-root, .polished-post-studio)) { padding: 0; }
    ${mobileWorkspace} :is(.email-mobile-body, .email-mobile-dialog-body, .message-mobile .email-mobile-body) { gap: 8px; padding: 10px 12px; }
    ${mobileWorkspace} :is(.native-summary h1, .home-title h1, .mobile-service-heading h1, .mobile-marketing-heading h1, .marketing-calendar-title h1, .email-mobile .email-mobile-title h1, .mobile-post-header h1, .email-mobile-dialog > header h2, .content-full-dialog > header h2) {
      font-size: ${typeSize.title}px; font-weight: 700; line-height: 1.2; letter-spacing: -.025em;
    }
    ${mobileWorkspace} :is(.email-mobile h3, .email-mobile-dialog h3, .native-summary h2, .marketing-calendar-title h2, .mobile-service h2) { font-size: ${typeSize.section}px; }
    ${mobileWorkspace} :is(.email-mobile-card p, .email-mobile-row, .email-mobile-message, .email-mobile-tabs button, .message-mobile-chip, .mobile-service-dialog, .mobile-service-copy strong) { font-size: ${typeSize.body}px; }
    ${lightWorkspace} :is(.mobile-post-header, .email-mobile-dialog > header, .content-full-dialog > header) { background: var(--card); color: var(--foreground); border-color: var(--border); }
    ${lightWorkspace} :is(.mobile-post-header, .email-mobile-dialog > header, .content-full-dialog > header) > button:not(.bg-primary) { color: var(--primary); background: var(--muted); }
    ${lightWorkspace} :is(.mobile-post-header, .email-mobile-dialog > header, .content-full-dialog > header) :is(h1, h2) { color: inherit; }
    ${lightWorkspace} :is(.mobile-post-header, .email-mobile-dialog > header, .content-full-dialog > header) p { color: var(--muted-foreground); }
    ${lightWorkspace} :is(.email-mobile-actions, .email-mobile-dialog > footer, .polished-post-studio .post-composer-footer) { border-color: var(--border); background: var(--card); }
    ${mobileWorkspace} :is(.email-mobile-actions, .email-mobile-dialog > footer, .post-composer-footer) :is(button, [role="button"]) { min-height: 44px; }
    ${mobileWorkspace} :is(.email-mobile-body, .email-mobile-dialog-body) :is(input:not([type="checkbox"], [type="radio"]), select, textarea) { font-size: ${typeSize.field}px; }
  }
`;

