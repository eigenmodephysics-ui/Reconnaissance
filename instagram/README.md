# The Instagram robot

Posts one concept a day as a carousel (drawing, idea, question), with the answer in the caption. It draws the images itself from `js/concepts.js`, so a correction in the app also corrects the posts to come. It is **off** until you start it.

## The buttons
Repository > **Actions** > **Instagram** > **Run workflow**. Choose one, then open the run to read the result.
1. **Check only, post nothing**: shows the next post and says which account is connected.
2. **Post the next one now**
3. **Start posting every day**: a little after 17:00 in Spain. If GitHub misses it, it tries again around 19:40.
4. **Stop posting every day**

If a daily post fails, the run turns red with the reason in plain words, and nothing is posted twice.

## Connect the account, once
1. In Instagram, switch the account to professional (creator or business) and keep it public.
2. At developers.facebook.com/apps: **Create App** > filter **Content management** > **Manage messaging & content on Instagram**. Choose or create a business portfolio.
3. In business.facebook.com: **Settings > Business settings > Accounts > Instagram accounts > Add**, and sign in to the account.
4. Back in the app: **Use cases > Customize > API setup with Unified login > Create new configuration**. Keep the defaults (they include `instagram_content_publish` and a key that never expires).
5. Under **Generate access tokens**: **Add account**, role **Instagram Tester**. Accept the invitation on instagram.com in a browser: **Settings > Website permissions > Apps and websites > Tester invites**. Refresh, then **Generate token** and copy it. It is shown once.
6. In this repository: **Settings > Secrets and variables > Actions > New repository secret**. Name `INSTAGRAM_TOKEN`, value: the key. Never put the key in a file: this repository is public.
7. Run **1. Check only**, then **2. Post the next one now**, then **3. Start posting every day**.

If the key opens several Instagram accounts, add a repository **variable** `INSTAGRAM_ACCOUNT` with the right name.

## For whoever maintains it
- `slides.mjs` draws and writes the caption, `robot.mjs` posts, `.github/workflows/instagram.yml` sets the time and the language (`INSTAGRAM_LANGUAGE`: `en` or `fr`).
- The branch `instagram` is its memory: `state.json` and the images. To post a concept again, remove its line there and delete the post on Instagram.
