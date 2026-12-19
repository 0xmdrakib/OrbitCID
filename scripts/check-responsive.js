// playwright-cli run-code --filename scripts/check-responsive.js (next start on port 3197)
async page => {
  const results = [];
  for (const width of [320,390,768,1012,1440]) {
    const context = await page.context().browser().newContext({viewport:{width,height:900},hasTouch:width<1000});
    const p = await context.newPage();
    for (const path of ["","console","terms","privacy"]) {
      await p.goto("http://127.0.0.1:3197/"+path);
      await p.getByRole("link",{name:path==="console"?"Home":"Sign in",exact:true}).waitFor({timeout:20000});
      await p.locator("main h1").waitFor();
      if(path==="console"){
        const google = p.getByRole("button",{name:"Continue with Google"});
        await google.locator("img").evaluate(img=>img.decode());
        const centered = await p.locator("main > *").evaluateAll(nodes=>nodes.every(node=>{
          const box=node.getBoundingClientRect();
          return Math.abs(box.left+box.width/2-innerWidth/2)<1;
        }));
        if(!centered || (await google.boundingBox()).height<44) results.push({width,path,errors:["sign-in layout"]});
      }
      const errors = await p.evaluate(()=>[...document.querySelectorAll("body,main,h1,h2,pre,code,a,button,nav,section")].filter(el=>el.scrollWidth>el.clientWidth+1 || el.getBoundingClientRect().right>innerWidth+1).map(el=>el.tagName));
      if(errors.length) results.push({width,path,errors});
      await p.screenshot({path:"output/playwright/"+(path||"home")+width+".png",fullPage:true});
      if(!path){
        const click = async el => width<1000 ? el.tap() : el.click();
        await click(p.getByRole("link",{name:"How it works",exact:true}));
        await p.waitForURL("**/#setup");
        for(const item of await p.locator(".questions summary").all()){
          await click(item);
          if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)) results.push({width,path,errors:["FAQ"]});
        }
        await p.screenshot({path:"output/playwright/questions"+width+".png",fullPage:true});
        await click(p.getByRole("link",{name:"Sign in",exact:true}));
        await p.getByRole("button",{name:"Continue with Google"}).waitFor({timeout:6000});
      }
    }
    await context.close();
  }
  if(results.length) throw Error(JSON.stringify(results));
  return {screens:20,overflow:results};
}
