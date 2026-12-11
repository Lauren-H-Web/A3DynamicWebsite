# Wild North CMS

A static, vanilla JavaScript CMS for a field guide to nature locations in Canada. It uses Firebase Authentication and Realtime Database, with the Firebase SDK imported from Google's CDN. It can be hosted on GitHub Pages and does not require a build step or server-side runtime.

## Set up Firebase

1. Create a Firebase project and register a web app.
2. In **Authentication → Sign-in method**, enable **Email/Password**. Create administrator accounts in the Firebase console; this CMS has no public sign-up form.
3. Create a Realtime Database and copy its exact URL from the Realtime Database page in the Firebase console. It may use either the `firebasedatabase.app` or `firebaseio.com` domain.
4. Copy the web app settings into `firebase-config.js`, including that exact URL as `databaseURL`. Do not guess this value from your project ID. Firebase web configuration is visible to visitors; access must be protected by Authentication and database rules.
5. In **Authentication → Settings → Authorized domains**, add your GitHub Pages domain (for example, `username.github.io`).
6. Manually upload the project files to your GitHub repository and enable GitHub Pages. Open the published site over HTTPS.

Example Realtime Database rules for an admin-only CMS:

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": "auth != null"
  }
}
```

These rules allow every authenticated account to read and edit the CMS. Only create accounts for trusted administrators. For stricter access control, use Firebase custom claims and check the admin claim in the rules.

## Data structure

The CMS stores each location and its visitor details together under `spots`:

```text
spots/{id}
  name: "Moraine Lake"
  location: "Banff National Park, Alberta"
  image: "https://..."
  hoursOpen: "Daily, 8 am–8 pm"
  trailLength: "5.2 km return"
  keyPoints: "Arrive early\nBring water\nCheck trail conditions"
```

The **List of Spots** page manages the spot name, location, and optional photo URL. The **More Details** page manages hours, trail length, and key points for an existing spot. Both pages use the same record, so names and locations stay in sync. Enter key points on separate lines.

Image files are not uploaded by the CMS. Manually upload images to GitHub or another public host, then paste the public `http` or `https` URL into the photo URL field.

## Using the CMS

- Sign in with an administrator account.
- Add spots on **List of Spots**.
- Select a spot or choose **Details** to enter or update its visitor information on **More Details**.
- Use **Edit** to update a spot's name, location, or photo URL. Deleting a spot also deletes its visitor details.
- Search each page using its search field.

This version reads and writes to the Realtime Database path `spots`. Existing `wildCats` and `families` data, if present, is left untouched and is not shown in this CMS.

## Troubleshooting

- A Realtime Database warning about its URL usually means `databaseURL` is missing or does not exactly match the instance URL shown in the Firebase console. The app requires an explicit URL and will keep sign-in disabled while the sample `YOUR_DATABASE_URL` value remains.
- An Identity Toolkit `400` means Firebase Authentication rejected the request. The CMS displays a more specific message for common cases; also check the request's response body in the browser's Network panel. Confirm Email/Password is enabled, the administrator account and password are correct, the API key is copied correctly, and the site's domain is authorized.
- A missing favicon is cosmetic; the project includes `favicon.svg` to avoid that request returning 404.
