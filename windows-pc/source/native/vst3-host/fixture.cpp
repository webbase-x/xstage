// CI-only synthetic instrument: deterministic note-on/off PCM, no user media.
#include "public.sdk/source/vst/vstaudioeffect.h"
#include "public.sdk/source/vst/vsteditcontroller.h"
#include "public.sdk/source/main/pluginfactory.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/vstspeaker.h"
using namespace Steinberg;
using namespace Steinberg::Vst;
static const FUID fixtureId(0x1842D325,0xAC2E4C17,0xB462D212,0xF98D3011);
static const FUID controllerId(0x1842D325,0xAC2E4C17,0xB462D212,0xF98D3012);
class FixtureController : public EditController {
public:
    static FUnknown* create(void*) { return static_cast<IEditController*>(new FixtureController); }
};
class Fixture : public AudioEffect {
    bool sounding=false;
public:
    Fixture() { setControllerClass(controllerId); }
    static FUnknown* create(void*) { return static_cast<IAudioProcessor*>(new Fixture); }
    tresult PLUGIN_API initialize(FUnknown* context) override {
        auto code=AudioEffect::initialize(context);
        if(code!=kResultOk)return code;
        addAudioOutput(STR16("Stereo"),SpeakerArr::kStereo);
        addEventInput(STR16("MIDI"),16);
        return kResultOk;
    }
    tresult PLUGIN_API process(ProcessData& data) override {
        if(data.inputEvents)for(int32 i=0;i<data.inputEvents->getEventCount();i++){
            Event e{};
            if(data.inputEvents->getEvent(i,e)==kResultOk){
                if(e.type==Event::kNoteOnEvent)sounding=e.noteOn.velocity>0;
                if(e.type==Event::kNoteOffEvent)sounding=false;
            }
        }
        if(data.numOutputs!=1||data.outputs[0].numChannels!=2)return kResultFalse;
        auto out=data.outputs[0].channelBuffers32;
        for(int32 i=0;i<data.numSamples;i++){
            out[0][i]=sounding?.125f:0.f;
            out[1][i]=sounding?-.125f:0.f;
        }
        data.outputs[0].silenceFlags=sounding?0:3;
        return kResultOk;
    }
};
BEGIN_FACTORY_DEF("X-Stage CI","https://github.com/webbase-x/xstage","")
DEF_CLASS2(INLINE_UID_FROM_FUID(fixtureId),PClassInfo::kManyInstances,kVstAudioEffectClass,
           "X-Stage synthetic fixture",0,"Instrument|Synth","1.0.0",kVstVersionString,Fixture::create)
DEF_CLASS2(INLINE_UID_FROM_FUID(controllerId),PClassInfo::kManyInstances,kVstComponentControllerClass,
           "X-Stage synthetic fixture controller",0,"","1.0.0",kVstVersionString,FixtureController::create)
END_FACTORY
