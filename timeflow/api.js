const endpoint = 'https://tdcmbskmlrwhbjrjyjkk.supabase.co/rest/v1/rpc/';
const anon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRkY21ic2ttbHJ3aGJqcmp5amtrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI2MTY4NTYsImV4cCI6MjA3ODE5Mjg1Nn0.FeYe75J8X_2LoQgG_JWyPNCKcuCL_otsmSW0s5bijAg';
const messages = {
  login:'รหัสบุคลากร รหัสผ่าน หรือรหัสเปิดใช้งานไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
  slow:'ลองหลายครั้งเกินไป กรุณารอ 10 นาทีแล้วลองใหม่',
  length:'ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษรและยาวไม่เกิน 72 ไบต์',
  expired:'หมดเวลาใช้งาน กรุณาเข้าสู่ระบบอีกครั้ง',
  forbidden:'บัญชีนี้ไม่มีสิทธิ์ทำรายการดังกล่าว',
  invalid:'ข้อมูลไม่ถูกต้อง กรุณาตรวจวันที่ เวลา และช่องที่กรอก',
  inactive:'วันที่เลือกอยู่นอกช่วงปฏิบัติงานของบุคลากร',
  conflict:'พบข้อมูลซ้ำหรือมีการแก้ไขจากที่อื่น กรุณาปิดหน้าต่างแล้วโหลดข้อมูลใหม่',
  range:'เลือกช่วงวันที่ต่อเนื่องไม่เกิน 366 วัน',
  network:'เชื่อมต่อไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่',
  server:'โหลดข้อมูลไม่สำเร็จ โปรดลองใหม่อีกครั้ง',
  reload:'มีการแก้ไขค่าจากที่อื่น กรุณาปิดหน้าต่างแล้วโหลดใหม่',
  bad_mapping:'ไม่พบรหัสบุคลากรในทะเบียน กรุณาตรวจรายการจับคู่',
  scanrange:'ตรวจวันเริ่มรับข้อมูลและเลือกช่วงไม่เกิน 30 วันจนถึงวันนี้',
  paused:'เครื่องนี้ปิดรับรายการลงเวลาอยู่',
  pending:'มีคำสั่งรอดำเนินการอยู่ โปรดตรวจสอบประวัติ',
  stale:'กด “อ่านข้อมูลเครื่องใหม่” แล้วลองอีกครั้งภายใน 5 นาที',
  unsent:'เครื่องมีบันทึกเวลามากกว่าที่เซิร์ฟเวอร์รับไว้ กรุณาดึงข้อมูลย้อนหลังก่อนลบ',
  timeout:'หมดเวลารอ โปรดตรวจประวัติก่อนส่งซ้ำ',
};
function failure(code) {
  return Object.assign(new Error(messages[code] || messages.server), {code});
}
async function post(name, body) {
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),16000);
  try {
    const res = await fetch(endpoint+name,{
      method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
      headers:{'Content-Type':'application/json',apikey:anon,Authorization:'Bearer '+anon},
      body:JSON.stringify(body)
    });
    if(!res.ok) {
      if(body.op==='scanner')throw Object.assign(new Error('จัดการเครื่องไม่สำเร็จ (HTTP '+res.status+') '+([401,403].includes(res.status)?'กรุณาตรวจสิทธิ์บัญชี':'โปรดตรวจประวัติก่อนลองใหม่')),{code:'http'});
      throw failure('server');
    }
    const result = await res.json();
    if(result?.error) throw failure(result.error);
    return result;
  } catch(err) {
    if(err.name==='AbortError')throw failure('timeout');
    if(typeof err.code==='string') throw err;
    throw failure('network');
  } finally { clearTimeout(timeout); }
}

export const rpc = (op,p,token) => post('timeflow',{op,p,token});


export const pushDevice=(token,endpoint=null,enable=false)=>post('tf_device',{token,endpoint,enable});
