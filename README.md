# Invitation page

The page a guest opens from WhatsApp. Plain files, no build step: upload the whole folder to any static host with https.

After it has an address, for example https://example.com/:

1. In `index.html`, change `og:image` to the full address of `img/preview.jpg`, so WhatsApp shows the picture.
2. Build the app with `--dart-define=INVITE_SITE=https://example.com/` (keep the last slash). Without it the app sends the invitation as text.

Try it with made-up data: open `index.html#demo` (one guest) or `#demo-group` (a group chat), and add `.en` for English.

To draw the pictures again: `flutter test test/site_art_test.dart --dart-define=ART=invite_site/img`, then turn them into webp and jpg.
