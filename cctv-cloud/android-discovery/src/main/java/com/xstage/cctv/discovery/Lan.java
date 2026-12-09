package com.xstage.cctv.discovery;
import java.util.*;
public final class Lan {
  public static boolean privateIp(String ip){if(ip==null)return false;String[] p=ip.split("\\.",-1);if(p.length!=4)return false;int[] x=new int[4];try{for(int i=0;i<4;i++){if(!p[i].matches("0|[1-9][0-9]{0,2}"))return false;x[i]=Integer.parseInt(p[i]);if(x[i]>255)return false;}}catch(Exception e){return false;}return x[0]==10||(x[0]==172&&x[1]>=16&&x[1]<=31)||(x[0]==192&&x[1]==168);}
  public static List<String> hosts(String input){if(input.endsWith("/24")){String ip=input.substring(0,input.length()-3);if(!privateIp(ip)||!ip.endsWith(".0"))throw new IllegalArgumentException();String p=ip.substring(0,ip.lastIndexOf('.')+1);List<String> out=new ArrayList<>();for(int i=1;i<=254;i++)out.add(p+i);return out;}if(!privateIp(input))throw new IllegalArgumentException();return Collections.singletonList(input);}
  public static boolean rtsp(String line){return line!=null&&line.matches("RTSP/[12]\\.0 [1-5][0-9]{2}(?: .*)?");}
}