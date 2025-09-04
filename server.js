// server.js
const express = require('express');
const multer = require('multer');
const fetch = require('node-fetch');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const upload = multer({ dest: 'uploads/' });
const app = express();

// ===== CONFIGURE THIS =====
// Replace with the Mastodon instance where your account lives (e.g. "https://mastodon.social")
const MASTODON_INSTANCE = 'https://mastodon.social';

// ACCESS TOKEN: you provided this token. Keep it secret.
// For production, use environment variables instead of hardcoding.
const ACCESS_TOKEN = 'zYcq8vtiA16PGU5p6IGrJJYUQKpEZgcaH1wKwBt-LXo';
// ==========================

app.post('/upload-and-post', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const filePath = req.file.path;
  try {
    // 1) Upload media to Mastodon
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });

    const uploadResp = await fetch(`${MASTODON_INSTANCE}/api/v1/media`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN}`
        // Note: do NOT set Content-Type here — form-data will handle it
      },
      body: form
    });

    if (!uploadResp.ok) {
      const txt = await uploadResp.text();
      console.error('Media upload failed:', txt);
      throw new Error('Media upload failed: ' + txt);
    }

    const mediaJson = await uploadResp.json();
    const mediaId = mediaJson.id;

    // 2) Create status referencing the uploaded media
    const statusText = req.body.text || '';
    const params = new URLSearchParams();
    params.append('status', statusText);
    params.append('media_ids[]', mediaId.toString());

    const postResp = await fetch(`${MASTODON_INSTANCE}/api/v1/statuses`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    if (!postResp.ok) {
      const txt = await postResp.text();
      console.error('Status post failed:', txt);
      throw new Error('Status post failed: ' + txt);
    }

    const postJson = await postResp.json();

    // success
    res.json({ status_id: postJson.id, url: postJson.url });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  } finally {
    // cleanup uploaded temp file
    try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }
  }
});

// serve index.html and client files from current directory
app.use(express.static(path.join(__dirname)));

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
