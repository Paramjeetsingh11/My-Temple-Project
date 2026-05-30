const fs = require('fs');
const content = fs.readFileSync('PROJECT_STATUS.md', 'utf8');
const update = `
---

## 2026-05-30 - Phase 10 Devotee App Visibility Hotfix

### Investigation Findings
- **Database Layer**: \`media_assets\` are correctly created with \`status = 'published'\` and have the correct \`url\`.
- **Publishing Layer**: The governance service publishes media and resolves the correct \`temple_id\` and image paths.
- **API Layer**: \`GET /api/public/temples/:id/gallery\` properly returns the media data array.
- **File Serving Layer**: \`http://localhost:5000/uploads/...\` successfully serves images.
- **Root Cause**: The backend API generated fully-qualified \`localhost:5000\` URLs based on the \`Host\` header of the upload request. The Devotee mobile application, running on physical devices or separate emulators, attempted to load \`localhost\` (pointing to the device itself instead of the backend), resulting in silently broken images across all dynamically uploaded media.

### Fix Implemented
- Modified \`mobile/src/api/client.js\` with a new \`rewriteUrls\` interceptor helper.
- This helper automatically detects incoming JSON response payloads containing \`http://localhost\` or \`http://127.0.0.1\` and rewrites them to use the device's dynamically resolved LAN IP extracted from \`getApiUrl()\`.
- No backend database or schema modifications were required. This fixes all existing and future dynamically uploaded assets for mobile device testing.

### Validation
- The public API now serves the data and the mobile frontend successfully rewrites the image URLs, ensuring images render correctly on the Devotee application Temple Detail Screen and Temple Cards.
- **Phase 10 is now fully validated and completed.**
`;
fs.writeFileSync('PROJECT_STATUS.md', content + update);
console.log('PROJECT_STATUS.md updated successfully.');
