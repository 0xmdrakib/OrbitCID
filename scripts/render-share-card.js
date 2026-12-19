// Run with playwright-cli run-code --filename scripts/render-share-card.js on the built homepage.
async page => {
  await page.setViewportSize({width:1200,height:630});
  await page.goto("http://127.0.0.1:3197/");
  await page.locator(".hero .art").waitFor();
  await page.evaluate(async()=>{
    const frame=document.createElement("div");
    frame.id="share";
    const brand=document.querySelector(".wordmark").cloneNode(true);
    const image=brand.querySelector("img");
    image.src="/brand/orbitcid-mark.png";
    const copy=document.createElement("div");
    copy.append(brand,document.querySelector(".hero h1").cloneNode(true),document.querySelector(".hero .eyebrow").cloneNode(true));
    frame.append(copy,document.querySelector(".hero .art").cloneNode(true));
    document.body.replaceChildren(frame);
    await image.decode();
    await document.fonts.ready;
  });
  await page.addStyleTag({content:`
    #share {display:grid;grid-template-columns:510px 620px;align-items:center;width:1200px;height:630px;padding-left:70px;background:linear-gradient(119deg,#fffdf8 25%,#f4e8d6)}
    #share .wordmark {display:inline-flex;font-size:48px;gap:14px;letter-spacing:-.055em}
    #share img {width:66px;height:66px}
    #share h1 {font-size:108px;letter-spacing:-.065em;line-height:1;margin:60px 0 68px}
    #share .eyebrow {font:600 23px/1.2 Consolas,monospace;letter-spacing:.14em;gap:15px;margin:0;color:#723116}
    #share .eyebrow:before {width:40px;height:4px;border-radius:0}
    #share .art {width:610px;transform:translateX(-24px)}
  `});
  await page.screenshot({path:"frontend/public/og/orbitcid-orbit-v2.png",clip:{x:0,y:0,width:1200,height:630}});
  await page.reload();
}
