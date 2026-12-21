import Cocoa
import WebKit
let app=NSApplication.shared
let config=WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let page=WKWebView(frame:NSRect(x:0,y:0,width:1440,height:920),configuration:config)
class Delegate:NSObject,WKNavigationDelegate {
 func webView(_ webView: WKWebView,didFinish navigation:WKNavigation!){
  let js="""
  (()=>{const results=[];
  for(const name of Object.keys(VIEWS)){
    history.replaceState(null,'','#'+name);
    renderRoute();
    if(!document.querySelector('#screen').innerText.trim()||/NaN|undefined|Infinity/.test(document.querySelector('#screen').innerText))throw Error(name);
    results.push(name);
  }
  history.replaceState(null,'','#dash');renderRoute();
  document.querySelector('[data-mtab=stocks]').click();
  document.querySelector('[data-prng="5Y"]').click();
  if(!document.querySelector('#perfbox svg'))throw Error('no plot');
  return results.join(', ')+' / '+document.querySelector('#coverage').textContent})()
  """
  webView.evaluateJavaScript(js){ v,e in
    if let error=e{print(error);exit(1)}
    print("PASS WebKit",v ?? "");exit(0)
  }
 }
}
let delegate=Delegate()
page.navigationDelegate=delegate
let url=URL(fileURLWithPath:CommandLine.arguments[1])
page.loadFileURL(url,allowingReadAccessTo:url)
DispatchQueue.main.asyncAfter(deadline:.now()+20){print("timeout");exit(2)}
app.run()
