# Enable Google sign-in

The buttons are connected to Supabase OAuth on the homepage account drawer and sample-box sign-in. Google is enabled in Supabase. The production Site URL and exact account/sample-box return URLs are saved. The supplied Google Cloud client now allows the Supabase callback and both www and apex website origins. The live website reaches Google’s account chooser; final account consent remains with the user. Email/password continues to work.

1. Open Google Cloud Console → Google Auth Platform. Select or create the business project and complete Branding, Audience and Data Access for a public web application. Request only the basic email/profile/openid scopes required for sign-in. Publish the app for customer use when its Google configuration is ready.
2. Open Clients → Create client → Web application. Add `https://www.shivpremagencies.in` as an authorised JavaScript origin.
3. Add this exact authorised redirect URI: `https://ohxxgfoqnbgyrgvifips.supabase.co/auth/v1/callback`. Create the client, then copy its Client ID and Client Secret.
4. Open https://supabase.com/dashboard/project/ohxxgfoqnbgyrgvifips/auth/providers → Google. Enable Google, paste the Client ID and Client Secret into their matching fields, and Save. These Google credentials belong in Supabase, not in public Vercel variables.
5. Under Supabase Authentication → URL Configuration, set Site URL to `https://www.shivpremagencies.in`. Add these Redirect URLs:
   - `https://www.shivpremagencies.in/`
   - `https://www.shivpremagencies.in/?auth=google`
   - `https://www.shivpremagencies.in/sample-box.html?auth=google`
6. Open the live website in a regular browser, choose Account → Continue with Google and complete Google sign-in. Confirm your account is displayed and sign out. Repeat from the sample box and confirm the seven-fragrance selection remains saved.

The existing profile trigger creates customer profiles for new Google accounts. Google sign-in does not grant administrator privileges.

Reference: https://supabase.com/docs/guides/auth/social-login/auth-google
