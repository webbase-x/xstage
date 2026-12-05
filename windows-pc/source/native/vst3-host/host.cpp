// X-Stage optional isolated VST3 process, protocol 1 (Windows x64).
// Only one selected module, one stereo output, zero/one stereo input bus.
// No GUI, preset persistence, latency compensation or automatic plugin scan.
#include <windows.h>
#include <objbase.h>
#include <wincrypt.h>
#include <nlohmann/json.hpp>
#include "public.sdk/source/vst/hosting/module.h"
#include "public.sdk/source/vst/hosting/plugprovider.h"
#include "public.sdk/source/vst/hosting/hostclasses.h"
#include "public.sdk/source/vst/hosting/eventlist.h"
#include "public.sdk/source/vst/hosting/parameterchanges.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstmidicontrollers.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"
#include "pluginterfaces/vst/vstspeaker.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <filesystem>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

using json = nlohmann::json;
using namespace Steinberg;
using namespace Steinberg::Vst;
constexpr std::size_t MaxLine = 128 * 1024;
constexpr int MaxFrames = 4800;

static void require(bool ok, const char* reason) {
    if (!ok) throw std::runtime_error(reason);
}
static std::vector<unsigned char> decode(const std::string& text, size_t expected) {
    require(text.size() == ((expected+2)/3)*4, "invalid base64 length");
    DWORD length = 0;
    require(CryptStringToBinaryA(text.data(), DWORD(text.size()), CRYPT_STRING_BASE64 | CRYPT_STRING_STRICT,
                                 nullptr, &length, nullptr, nullptr) && length == expected, "invalid base64");
    std::vector<unsigned char> result(length);
    require(CryptStringToBinaryA(text.data(), DWORD(text.size()), CRYPT_STRING_BASE64 | CRYPT_STRING_STRICT,
                                 result.data(), &length, nullptr, nullptr), "invalid base64");
    return result;
}
static std::string encode(const std::vector<float>& pcm) {
    const auto* bytes = reinterpret_cast<const BYTE*>(pcm.data());
    DWORD length=0, size=DWORD(pcm.size()*sizeof(float));
    require(CryptBinaryToStringA(bytes,size,CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,nullptr,&length)!=0,"encode failed");
    std::string result(length,'\0');
    require(CryptBinaryToStringA(bytes,size,CRYPT_STRING_BASE64|CRYPT_STRING_NOCRLF,result.data(),&length)!=0,"encode failed");
    result.resize(std::strlen(result.c_str()));
    return result;
}
static int hexDigit(char c) {
    if(c>='0'&&c<='9')return c-'0';
    if(c>='a'&&c<='f')return c-'a'+10;
    if(c>='A'&&c<='F')return c-'A'+10;
    throw std::runtime_error("invalid MIDI hex");
}
class Session {
    IPtr<HostApplication> host = owned(new HostApplication);
    VST3::Hosting::Module::Ptr module;
    IPtr<PlugProvider> provider;
    IPtr<IComponent> component;
    IPtr<IEditController> controller;
    FUnknownPtr<IAudioProcessor> processor;
    FUnknownPtr<IMidiMapping> mapping;
    bool active=false, processing=false;
    int inputs=0, events=0, maxFrames=0, rate=0;
    int64 position=0;
    EventList eventList{2048}, outputEvents{1024};
    ParameterChanges parameters{1024}, outputParameters{1024};
    std::array<std::array<bool,128>,16> notes{};
    std::array<std::vector<float>,2> in, out;

    void note(int ch, int key, int velocity, bool on) {
        Event event{};
        event.busIndex=0; event.sampleOffset=0;
        if(on) {
            event.type=Event::kNoteOnEvent;
            event.noteOn.channel=int16(ch); event.noteOn.pitch=int16(key);
            event.noteOn.velocity=velocity/127.f; event.noteOn.noteId=-1;
        } else {
            event.type=Event::kNoteOffEvent;
            event.noteOff.channel=int16(ch); event.noteOff.pitch=int16(key);
            event.noteOff.velocity=velocity/127.f; event.noteOff.noteId=-1;
        }
        require(eventList.addEvent(event)==kResultOk,"event buffer exhausted");
        notes[ch][key]=on;
    }
    void parameter(int ch, int cc, double value) {
        if(!mapping)return;
        ParamID id{};
        if(mapping->getMidiControllerAssignment(0,int16(ch),CtrlNumber(cc),id)!=kResultOk)return;
        int32 index=0;
        auto* q=parameters.addParameterData(id,index);
        require(q && q->addPoint(0,value,index)==kResultOk,"parameter queue full");
    }
    void midi(const json& messages) {
        require(messages.is_array() && messages.size()<=1024,"too many MIDI messages");
        if(!events) return;
        for(const auto& item: messages) {
            const auto msg=item.get<std::string>();
            require(msg.size()==4||msg.size()==6,"unsupported MIDI size");
            auto byte=[&](int n){return 16*hexDigit(msg[n*2])+hexDigit(msg[n*2+1]);};
            const int status=byte(0), ch=status&15, kind=status&240, a=byte(1);
            const int b=msg.size()==6?byte(2):0;
            require(status>=128&&status<=239&&a<128&&b<128,"invalid MIDI data");
            require((kind==0xc0||kind==0xd0)?msg.size()==4:msg.size()==6,"invalid MIDI message size");
            if(kind==0x80||kind==0x90) note(ch,a,b,kind==0x90&&b!=0);
            else if(kind==0xb0) {
                if(a==120||a==123) for(int key=0;key<128;key++)if(notes[ch][key])note(ch,key,0,false);
                parameter(ch,a,b/127.);
            } else if(kind==0xe0) parameter(ch,kPitchBend,(a+128*b)/16383.);
            else if(kind==0xd0) parameter(ch,kAfterTouch,a/127.);
            // GM program/bank and poly-pressure mappings are not yet certified.
        }
    }
public:
    ~Session() {
        if(processing&&processor)processor->setProcessing(false);
        if(active&&component)component->setActive(false);
        mapping=nullptr; controller=nullptr; processor=nullptr; component=nullptr;
        provider=nullptr;
        PluginContextFactory::instance().setPluginContext(nullptr);
        module.reset();
    }
    json open(const json& req) {
        require(!module,"only one module per process");
        const auto path=req.at("plugin").get<std::string>();
        const auto nativePath=std::filesystem::u8path(path);
        require(nativePath.is_absolute()&&std::filesystem::exists(nativePath),"invalid plugin path");
        rate=req.at("sample_rate").get<int>(); maxFrames=req.at("block_frames").get<int>();
        require(rate>=8000&&rate<=192000&&maxFrames>=1&&maxFrames<=MaxFrames&&req.at("channels")==2,"unsupported audio setup");
        std::string error;
        module=VST3::Hosting::Module::create(path,error);
        require(bool(module),"module load failed");
        const auto& factory=module->getFactory();
        PluginContextFactory::instance().setPluginContext(host);
        factory.setHostContext(host);
        PlugProvider::setErrorStream(&std::cerr);
        auto infos=factory.classInfos();
        std::vector<VST3::Hosting::ClassInfo> audio;
        for(const auto& info:infos) if(info.category()==kVstAudioEffectClass)audio.push_back(info);
        require(audio.size()==1,"module must contain exactly one audio processor class");
        provider=owned(new PlugProvider(factory,audio.front(),true));
        require(provider->initialize(),"plugin initialization failed");
        component=provider->getComponentPtr();
        controller=provider->getControllerPtr();
        processor=FUnknownPtr<IAudioProcessor>(component.get());
        mapping=FUnknownPtr<IMidiMapping>(controller.get());
        require(component&&processor&&processor->canProcessSampleSize(kSample32)==kResultOk,"32-bit processing unavailable");
        inputs=component->getBusCount(kAudio,kInput);
        require((inputs==0||inputs==1)&&component->getBusCount(kAudio,kOutput)==1,"unsupported bus count");
        events=component->getBusCount(kEvent,kInput);
        require(events>=0&&events<=1,"unsupported event bus count");
        SpeakerArrangement stereo=SpeakerArr::kStereo;
        require(processor->setBusArrangements(inputs?&stereo:nullptr,inputs,&stereo,1)==kResultOk,"stereo arrangement rejected");
        require(component->activateBus(kAudio,kOutput,0,true)==kResultOk,"cannot activate output");
        if(inputs)require(component->activateBus(kAudio,kInput,0,true)==kResultOk,"cannot activate input");
        if(events)require(component->activateBus(kEvent,kInput,0,true)==kResultOk,"cannot activate events");
        ProcessSetup setup{kRealtime,kSample32,maxFrames,double(rate)};
        require(processor->setupProcessing(setup)==kResultOk,"processing setup failed");
        require(component->setActive(true)==kResultOk,"activation failed");
        active=true;
        const auto start=processor->setProcessing(true);
        require(start==kResultOk||start==kNotImplemented,"processing start failed");
        processing=true;
        require(processor->getLatencySamples()==0,"plugin needs latency compensation; not supported yet");
        for(auto& channel:in)channel.resize(maxFrames);
        for(auto& channel:out)channel.resize(maxFrames);
        return {{"channels",2},{"sample_rate",rate},{"audio_inputs",inputs},{"event_inputs",events}};
    }
    json process(const json& req) {
        require(processing,"open required");
        const int frames=req.at("frames").get<int>();
        require(frames>=1&&frames<=maxFrames,"invalid frame count");
        auto bytes=decode(req.at("pcm").get<std::string>(),size_t(frames)*8);
        for(int n=0;n<frames;n++)for(int c=0;c<2;c++){
            float v;
            std::memcpy(&v,bytes.data()+(n*2+c)*4,4);
            require(std::isfinite(v)&&std::abs(v)<=16,"invalid input PCM");
            in[c][n]=v;out[c][n]=0.f;
        }
        eventList.clear(); outputEvents.clear();parameters.clearQueue();outputParameters.clearQueue();
        midi(req.value("midi",json::array()));
        float* inPtrs[2]={in[0].data(),in[1].data()}, *outPtrs[2]={out[0].data(),out[1].data()};
        AudioBusBuffers input,output;
        input.numChannels=output.numChannels=2;
        input.channelBuffers32=inPtrs;output.channelBuffers32=outPtrs;
        ProcessData data;
        data.processMode=kRealtime;data.symbolicSampleSize=kSample32;data.numSamples=frames;
        data.numInputs=inputs;data.inputs=inputs?&input:nullptr;data.numOutputs=1;data.outputs=&output;
        data.inputEvents=events?&eventList:nullptr;
        data.outputEvents=&outputEvents;data.inputParameterChanges=&parameters;data.outputParameterChanges=&outputParameters;
        ProcessContext context{};
        context.sampleRate=rate;context.projectTimeSamples=position;context.state=ProcessContext::kPlaying;
        data.processContext=&context;
        require(processor->process(data)==kResultOk,"process failed");
        position+=frames;
        std::vector<float> pcm(size_t(frames)*2);
        for(int n=0;n<frames;n++)for(int c=0;c<2;c++){
            float v=out[c][n];
            require(std::isfinite(v)&&std::abs(v)<=16,"invalid output PCM");
            pcm[n*2+c]=v;
        }
        return {{"pcm",encode(pcm)}};
    }
};

int main() {
    static_assert(sizeof(float)==4,"float32 required");
    const auto co=CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED);
    if(FAILED(co))return 2;
    {
        Session session;
        std::string line;
        char ch;
        while(std::cin.get(ch)){
            if(ch!='\n'){
                if(line.size()>=MaxLine)return 3;
                line.push_back(ch);continue;
            }
            json reply={{"protocol",1},{"id",0},{"ok",false}};
            bool failed=false;
            try {
                auto req=json::parse(line);
                reply["id"]=req.at("id");
                require(req.at("protocol")==1,"invalid protocol");
                const auto op=req.at("op").get<std::string>();
                json response;
                if(op=="open")response=session.open(req);
                else if(op=="process")response=session.process(req);
                else throw std::runtime_error("unsupported operation");
                reply.update(response);reply["ok"]=true;
            }catch(const std::exception& e){
                reply["error"]=e.what();failed=true;
            }
            std::cout<<reply.dump()<<'\n'<<std::flush;
            if(failed)break;
            line.clear();
        }
    }
    CoUninitialize();
    return 0;
}
