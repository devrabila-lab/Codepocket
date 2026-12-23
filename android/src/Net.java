package win.rollsgame.codepocket;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
final class Net {
 static String origin(String address){
  URI uri=URI.create(address.trim());
  if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getRawUserInfo()!=null||uri.getQuery()!=null||uri.getFragment()!=null||!uri.getPath().matches("/?")||uri.getPort()!=-1)throw new IllegalArgumentException();
  return "https://"+uri.getHost().toLowerCase(Locale.ROOT);
 }
 static String post(String host,String path,String value)throws IOException{
  HttpURLConnection c=(HttpURLConnection)new URL(origin(host)+path).openConnection();
  c.setConnectTimeout(9000);c.setReadTimeout(10000);c.setUseCaches(false);c.setInstanceFollowRedirects(false);
  c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","text/plain");c.setRequestProperty("Origin",host);
  try{
   try(OutputStream out=c.getOutputStream()){out.write(value.getBytes(StandardCharsets.US_ASCII));}
   if(c.getResponseCode()==401)return null;
   if(c.getResponseCode()!=200)throw new IOException();
   try(InputStream in=c.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream()){
    byte[] buf=new byte[2048];
    for(int n;(n=in.read(buf))!=-1;){if(data.size()+n>4096)throw new IOException();data.write(buf,0,n);}
    return data.toString("UTF-8");
   }
  }finally{c.disconnect();}
 }
}
