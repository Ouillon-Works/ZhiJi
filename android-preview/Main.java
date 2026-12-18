package works.ouillon.shell;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.widget.Toast;
import android.widget.FrameLayout;
import android.os.Build;
import android.os.SystemClock;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.ViewGroup;
import org.json.JSONObject;
import java.io.*;
import java.util.*;

public class Main extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private WebView web;
  private PermissionRequest mic;
  private ValueCallback<Uri[]> chooser;
  private String backup;
  private String midiFile;

  private boolean local(Uri u) {
    return "https".equals(u.getScheme()) && HOST.equals(u.getAuthority());
  }

  private static final String ORIGIN = "https://"+HOST;
  private WebMessagePort channel;
  private String endpoint;
  private long expires;

  private boolean journal() { return getPackageName().equals("works.ouillon.zhiji"); }
  private boolean trusted() {
    return web!=null && web.getUrl()!=null && local(Uri.parse(web.getUrl()))
        && "/index.html".equals(Uri.parse(web.getUrl()).getPath());
  }

  private synchronized void clearGrant() {
    endpoint=null;
    expires=0;
  }
  private synchronized boolean grant(String url) {
    clearGrant();
    Uri uri=Uri.parse(url);
    if(!"https".equals(uri.getScheme()) || local(uri) || uri.getHost()==null ||
       uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null ||
       uri.getPath()==null || !uri.getPath().endsWith("/chat/completions")) return false;
    endpoint=url;
    expires=SystemClock.elapsedRealtime()+20000;
    return true;
  }
  private synchronized boolean authorized(WebResourceRequest r) {
    if(!journal() || r.isForMainFrame() || endpoint==null ||
       !endpoint.equals(r.getUrl().toString()) || SystemClock.elapsedRealtime()>expires) return false;
    if("OPTIONS".equals(r.getMethod())) return true;
    if(!"POST".equals(r.getMethod())) return false;
    clearGrant();
    return true;
  }
  private void detach() {
    clearGrant();
    if(channel!=null) { channel.close(); channel=null; }
  }
  private void connect() {
    if(!journal() || !trusted() || channel!=null) return;
    WebMessagePort[] pair=web.createWebMessageChannel();
    channel=pair[0];
    final WebMessagePort current=channel;
    current.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
      @Override public void onMessage(WebMessagePort from,WebMessage msg) {
        if(current!=channel || !trusted()) return;
        try {
          JSONObject data=new JSONObject(msg.getData());
          String op=data.getString("op");
          if("save".equals(op)) saveBackup(data.getString("data"));
          else if("authorize".equals(op)){
            boolean ok=grant(data.getString("url"));
            current.postMessage(new WebMessage(data.getInt("seq")+":"+(ok?"ok":"denied")));
          } else if("reset".equals(op)) clearGrant();
        } catch(Exception ignored) { clearGrant(); }
      }
    });
    web.postWebMessage(new WebMessage("zhiji-local",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
  }
  private void saveBackup(String data) {
    if(backup!=null || data==null || data.length()>5000000) { message("无法导出，请检查备份大小"); return; }
    backup=data;
    try {
      String name="zhiji-"+java.time.LocalDate.now()+".zhiji";
      startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
        .putExtra(Intent.EXTRA_TITLE,name),3);
    } catch(ActivityNotFoundException e) {
      backup=null;
      message("没有可用的文件管理器");
    }
  }

  // Padding belongs to the host, never WebView: it must resize the CSS viewport.
  private void installContent() {
    FrameLayout host=new FrameLayout(this);
    host.setBackgroundColor(getPackageName().endsWith(".groovelab") ? 0xff15191a : 0xfffbfaf5);
    host.addView(web,new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.MATCH_PARENT));
    if(Build.VERSION.SDK_INT>=30) {
      getWindow().setDecorFitsSystemWindows(false);
      getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
      getWindow().setNavigationBarColor(android.graphics.Color.TRANSPARENT);
      host.setOnApplyWindowInsetsListener((v,insets)->{
        android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()
          |WindowInsets.Type.displayCutout()|WindowInsets.Type.mandatorySystemGestures()
          |WindowInsets.Type.ime());
        v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    setContentView(host);
    if(Build.VERSION.SDK_INT>=30) {
      int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
      WindowInsetsController c=getWindow().getInsetsController();
      if(c!=null) c.setSystemBarsAppearance(getPackageName().endsWith(".groovelab")?0:mask,mask);
      host.requestApplyInsets();
    }
  }

  private void requestMidi(String file) {
    if(midiFile!=null) return;
    try(InputStream check=getAssets().open(file)) {
      midiFile=file;
      startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
        .addCategory(Intent.CATEGORY_OPENABLE).setType("audio/midi")
        .putExtra(Intent.EXTRA_TITLE,file.substring(file.lastIndexOf('/')+1)),4);
    } catch(IOException | ActivityNotFoundException e) {
      midiFile=null;
      message("未能打开乐谱，请通过曲页获取原谱。");
    }
  }

  private void message(String s) { Toast.makeText(this,s,Toast.LENGTH_LONG).show(); }

  public void onCreate(Bundle saved) {
    super.onCreate(saved);
    web=new WebView(this);
    installContent();
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setSupportMultipleWindows(false);
    s.setGeolocationEnabled(false);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
    web.setWebViewClient(new WebViewClient(){
      @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap favicon) {
        detach();
      }
      @Override public void onPageFinished(WebView v,String url) {
        if((ORIGIN+"/index.html").equals(url)) connect();
      }
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){
        Uri u=r.getUrl();
        if(local(u) && r.isForMainFrame() && r.hasGesture() && trusted() &&
           getPackageName().endsWith(".singisland") &&
           u.getPath()!=null && u.getPath().matches("/mutopia/[0-9]{1,12}[.]mid")){
          requestMidi(u.getPath().substring(1));
          return true;
        }
        if(local(u)) return !r.isForMainFrame() || !"/index.html".equals(u.getPath());
        if(r.isForMainFrame() && r.hasGesture() && "https".equals(u.getScheme())) {
          try {startActivity(new Intent(Intent.ACTION_VIEW,u));}
          catch(ActivityNotFoundException e){message("没有找到浏览器");}
        }
        return true;
      }
      public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r){
        Uri u=r.getUrl();
        if(authorized(r)) return null;
        String path=u.getPath();
        if(local(u) && "GET".equals(r.getMethod()) &&
           (!r.isForMainFrame() || "/index.html".equals(path)) && path!=null && path.startsWith("/") && !path.contains("..")){
          String ext=path.substring(path.lastIndexOf('.')+1);
          String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
          if(ext.equals("mjs") || ext.equals("js")) mime="application/javascript";
          if(ext.equals("svg")) mime="image/svg+xml";
          try{return new WebResourceResponse(mime,"utf-8",getAssets().open(path.substring(1)));}
          catch(IOException e){}
        }
        return new WebResourceResponse("text/plain","utf-8",404,"Not Found",null,null);
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb,FileChooserParams params){
        if(chooser!=null) chooser.onReceiveValue(null);
        chooser=cb;
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
          .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
        try {startActivityForResult(intent,1);}
        catch(ActivityNotFoundException e){cb.onReceiveValue(null);chooser=null;message("没有找到文件选择器");}
        return true;
      }
      public void onPermissionRequest(PermissionRequest r){
        if(!getPackageName().endsWith(".singisland") || !local(r.getOrigin()) || mic!=null ||
           !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){
          r.deny();return;
        }
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)
          r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else {mic=r;requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},2);}
      }
      public void onPermissionRequestCanceled(PermissionRequest r){if(r==mic) mic=null;}
    });
    web.loadUrl("https://"+HOST+"/index.html");
  }
  public void onRequestPermissionsResult(int code,String[] perms,int[] grants){
    super.onRequestPermissionsResult(code,perms,grants);
    if(code==2 && mic!=null){
      if(grants.length>0 && grants[0]==PackageManager.PERMISSION_GRANTED)
        mic.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
      else mic.deny();
      mic=null;
    }
  }
  protected void onActivityResult(int code,int result,Intent data){
    super.onActivityResult(code,result,data);
    if(code==1 && chooser!=null){
      ArrayList<Uri> list=new ArrayList<>();
      if(result==RESULT_OK && data!=null){
        ClipData items=data.getClipData();
        if(items!=null) for(int i=0;i<items.getItemCount();i++) list.add(items.getItemAt(i).getUri());
        else if(data.getData()!=null) list.add(data.getData());
      }
      list.removeIf(u->u==null || !"content".equals(u.getScheme()));
      chooser.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));
      chooser=null;
    }
    if(code==4 && midiFile!=null){
      String file=midiFile;
      midiFile=null;
      if(result==RESULT_OK && data!=null && data.getData()!=null && "content".equals(data.getData().getScheme())){
        try(InputStream in=getAssets().open(file);
            OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
          byte[] block=new byte[8192];
          int count;
          while((count=in.read(block))!=-1) out.write(block,0,count);
        } catch(Exception e){message("乐谱保存失败，请重试。");return;}
        message("原 MIDI 已保存");
      }
    }
    if(code==3 && backup!=null){
      String text=backup;
      backup=null;
      if(result==RESULT_OK && data!=null && data.getData()!=null){
        try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
          out.write(text.getBytes("UTF-8"));
        }catch(Exception e){message("备份写入失败，请重新导出");return;}
        message("备份已导出");
      }
    }
  }
  public void onBackPressed(){if(web.canGoBack()) web.goBack();else super.onBackPressed();}
  protected void onDestroy(){
    detach();
    if(mic!=null) { mic.deny(); mic=null; }
    if(chooser!=null) { chooser.onReceiveValue(null); chooser=null; }
    web.destroy();
    super.onDestroy();
  }
}
