# Shivkara AI mobile

The Expo entry point is `mobile/index.ts`. The iOS and Android app opens on a public landing page. After sign-in, Create supports single drafts and monthly plans for social posts, emails, SMS messages, and SEO articles. Users can draft manually or use AI. Planned content is saved as drafts or topics for review. The AI planning guide uses existing business and brand context and can prefill a creation brief. Creation defaults are stored on the device.

The native workspace has Home, Marketing, Content, and Manage tabs. Marketing opens the workspace hub and the existing Social Posts, Email, Messages, and SEO Blogs flows inside the app. Content opens the media library. Manage opens the workspace directory and business tools. Administration appears for authorized accounts.

From `mobile`, run `npm ci`, `npm run typecheck`, and `npm start`. `npm run web` previews the landing page and module directory. The browser preview opens workspace destinations in the system browser. Native builds open the same destinations inside the app.

The TestFlight store profile is `production`. It uses the existing `ai.shivkara.mobile` bundle ID and the `@aarniva/shivkara-mobile` Expo project. Keep the signing credentials and Apple upload key outside this project. App Store review is a separate step after internal testing.
