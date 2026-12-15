# Wild North field guide CMS

A static, vanilla JavaScript site for listing and managing outdoor spots. It uses Firebase Authentication and Realtime Database through the Firebase CDN and can be hosted on GitHub Pages without a build step.

## Set up Firebase

1. In Firebase Authentication, enable **Email/Password** and create editor accounts in the Firebase console. There is no public sign-up form.
2. Create a Realtime Database and copy its exact URL into `databaseURL` in `firebase-config.js`. Keep the rest of the Firebase web app configuration in that file up to date.
3. Add your GitHub Pages host (for example, `username.github.io`) to Authentication's **Authorized domains**.
4. Configure Realtime Database rules so the public can read the field guide but only authenticated users can edit spots:

   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "spots": {
         ".read": true,
         ".write": "auth != null"
       }
     }
   }
   ```

   These rules allow any signed-in account to manage spots. Only create trusted editor accounts. For stricter access, use Firebase custom claims and restrict writes to an admin claim.
5. Upload the project files to your GitHub repository and enable GitHub Pages. Open the published site over HTTPS.

Firebase web configuration is visible to visitors; it is not a secret. Database rules and Authentication protect data access.

## Pages and spot data

- `index.html` displays the public list of spots and offers search by name or location.
- `login.html` signs editors in with Firebase Email/Password Authentication.
- `dashboard.html` is protected by a sign-in check and lets editors add, update, and delete spots.

Spots are stored together under the Realtime Database path `spots/{id}`:

```text
name: "Moraine Lake"
location: "Banff National Park, Alberta"
hoursOpen: "Daily, 8 am–8 pm"
trailLength: "5.2 km return"
image: "https://example.com/moraine-lake.jpg"
lat: 51.3217
lng: -116.186
```

Name, location, hours, and trail length are required. The photo URL and coordinates are optional; add both coordinates to show a Google Maps link. Images are not uploaded by the CMS: upload them manually to GitHub or another public host, then paste the public `http` or `https` URL into the dashboard.

## Troubleshooting

- Make sure `databaseURL` exactly matches the URL shown for your Realtime Database.
- If Firebase Authentication rejects sign-in, confirm Email/Password is enabled, the editor account exists, the password is correct, and the GitHub Pages host is authorized.
- If the public list cannot load, check the database rules allow reads at `spots`. If a save fails, check that the user is signed in and has write permission.
