package com.recipekeeper.ourtable.leggacypreview;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.print.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;

public class MainActivity extends Activity {
 private WebView web;
 private ValueCallback<Uri[]> picker;
 private String pending;
 private static final String ROOT="https://appassets.androidplatform.net/assets/";
 @Override public void onCreate(Bundle saved){
  super.onCreate(saved);
  web=new WebView(this);
  web.setFitsSystemWindows(true);
  setContentView(web);
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false);
  s.setAllowContentAccess(false); s.setBlockNetworkLoads(true);
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    String url=r.getUrl().toString();
    if(url.startsWith(ROOT)){
     String name=url.substring(ROOT.length());
     if(name.matches("[a-z]+[.](js|css|html)"))try{
      String mime=name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":"text/html";
      return new WebResourceResponse(mime,"UTF-8",getAssets().open(name));
     }catch(IOException ignored){}
    }
    return new WebResourceResponse("text/plain","UTF-8",404,"Not found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(picker!=null)picker.onReceiveValue(null);picker=cb;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
    i.putExtra(Intent.EXTRA_MIME_TYPES,p.getAcceptTypes());
    try{startActivityForResult(i,1);}catch(ActivityNotFoundException e){picker=null;cb.onReceiveValue(null);}
    return true;
   }
  });
  web.addJavascriptInterface(new Bridge(),"Leggacy");
  web.loadUrl(ROOT+"index.html");
 }
 public final class Bridge{
  @JavascriptInterface public void exportBook(String json){
   if(json==null||json.length()>25000000)return;
   runOnUiThread(()->{
    if(pending!=null)return; pending=json;
    Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,"Leggacy-"+System.currentTimeMillis()+".json");
    try{startActivityForResult(i,2);}catch(ActivityNotFoundException e){pending=null;notice("No file picker available");}
   });
  }
  @JavascriptInterface public void printBook(){runOnUiThread(()->getSystemService(PrintManager.class).print("Leggacy",web.createPrintDocumentAdapter("Leggacy"),null));}
 }
 private void notice(String t){Toast.makeText(this,t,Toast.LENGTH_LONG).show();}
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
  if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
  if(code==1&&picker!=null){picker.onReceiveValue(uri==null?null:new Uri[]{uri});picker=null;}
  if(code==2){
   final String json=pending; pending=null; final Uri dest=uri;
   if(dest==null||json==null)return;
   new Thread(()->{
    try{try(OutputStream out=getContentResolver().openOutputStream(dest,"wt")){if(out==null)throw new IOException();out.write(json.getBytes("UTF-8"));}runOnUiThread(()->notice("Export complete"));}
    catch(Exception e){runOnUiThread(()->notice("Export failed. Try another folder."));}
   }).start();
  }
 }
 @Override public void onBackPressed(){web.evaluateJavascript("(()=>{let d=document.querySelector('dialog[open]:last-of-type')||Array.from(document.querySelectorAll('dialog[open]')).pop();if(!d)return false;d.close();return true})()",x->{if(!"true".equals(x))finish();});}
 @Override protected void onDestroy(){if(picker!=null)picker.onReceiveValue(null);web.removeJavascriptInterface("Leggacy");web.destroy();super.onDestroy();}
}
