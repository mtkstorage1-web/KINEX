#include <Wire.h>
#include <WiFi.h>
#include <WiFiUdp.h>
const char *ID="left_hand"; // right_hand, waist, left_ankle or right_ankle
const char *SSID="", *PASSWORD="";
IPAddress macIP(192,168,1,42); // replace with Mac LAN IP for Wi-Fi
const int SDA_PIN=8, SCL_PIN=9; // ESP32-C3 Super Mini. Classic ESP32 usually 21,22
// Optional normally-open strap switch to GND. Set to 4 only if wired.
const int STRAP_PIN=-1;
WiFiUDP udp;
bool attached(){return STRAP_PIN>=0 && digitalRead(STRAP_PIN)==LOW;}
const char *strap(){return STRAP_PIN<0?"null":(attached()?"true":"false");}
void transmit(char *msg,int n){
 if(n<=0||n>=256)return;
 if(Serial)Serial.println(msg);
 if(*SSID&&WiFi.status()==WL_CONNECTED&&udp.beginPacket(macIP,4210)){
  udp.write((uint8_t*)msg,n);udp.endPacket();
 }
}
void reportState(const char *state){
 char msg[256];
 int n=snprintf(msg,sizeof(msg),R"({"id":"%s","state":"%s","strap":%s,"ms":%lu})",ID,state,strap(),(unsigned long)millis());
 transmit(msg,n);
}
const char *fault="missing";
uint8_t addr=0x68;
float bias[3]={};
uint32_t seqNo=0;
bool writeReg(uint8_t reg,uint8_t val){
 Wire.beginTransmission(addr); Wire.write(reg); Wire.write(val);
 return Wire.endTransmission()==0;
}
bool readRegs(uint8_t reg,int n){
 Wire.beginTransmission(addr); Wire.write(reg);
 return Wire.endTransmission(false)==0 && Wire.requestFrom(addr,(size_t)n)==n;
}
bool sample(float *v){
 if(!readRegs(0x3B,14))return false;
 for(int i=0;i<7;i++){
   int hi=Wire.read(),lo=Wire.read();
   int16_t raw=(hi<<8)|lo;
   if(i!=3)v[i<3?i:i-1]=raw/(i<3?2048.f:16.4f);
 }
 return true;
}
bool initSensor(){
 fault="missing";
 for(int a=104;a<=105;a++){
  addr=a;
  if(!readRegs(0x75,1)||Wire.read()!=0x68)continue;
  fault="read_error";
  if(!writeReg(0x6B,1))continue;
  delay(120);
  if(!writeReg(0x1A,3)||!writeReg(0x19,9)||!writeReg(0x1B,24)||!writeReg(0x1C,24))continue;
  float sum[3]={},v[6];
  for(int i=0;i<200;i++){
   if(i%25==0)reportState("calibrating");
   if(!sample(v)){fault="read_error";return false;}
   fault="unstable";
   float g2=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
   if(g2<.72||g2>1.32)return false;
   for(int j=0;j<3;j++){if(fabs(v[j+3])>25)return false;sum[j]+=v[j+3];}
   delay(10);
  }
  for(int j=0;j<3;j++)bias[j]=sum[j]/200;
  return true;
 }
 return false;
}
void setup(){
 if(STRAP_PIN>=0)pinMode(STRAP_PIN,INPUT_PULLUP);
 Serial.begin(230400);
 Wire.begin(SDA_PIN,SCL_PIN); Wire.setClock(400000);
 if(*SSID){WiFi.mode(WIFI_STA);WiFi.setAutoReconnect(true);WiFi.begin(SSID,PASSWORD);}
}
void loop(){
 static bool ready=false;
 if(!ready){ready=initSensor();if(!ready){reportState(fault);delay(350);}return;}
 static uint32_t last=0;
 uint32_t now=millis();
 if(now-last<10){delay(1);return;}last=now;
 float v[6];
 if(!sample(v)){ready=false;reportState("read_error");delay(350);return;}
 char msg[256];
 int n=snprintf(msg,sizeof(msg),R"({"id":"%s","strap":%s,"seq":%lu,"ms":%lu,"ax":%.4f,"ay":%.4f,"az":%.4f,"gx":%.2f,"gy":%.2f,"gz":%.2f})",ID,strap(),(unsigned long)seqNo++,(unsigned long)now,v[0],v[1],v[2],v[3]-bias[0],v[4]-bias[1],v[5]-bias[2]);
 transmit(msg,n);
}
