# Backend (ระบบหลังบ้าน WriteSpace Note & Co.)

ระบบหลังบ้านนี้ทำหน้าที่เชื่อมหน้าเว็บใน `frontend/` กับฐานข้อมูล MySQL ใน XAMPP (`writespace_db`)

## วิธีเปิดใช้งาน (2 ขั้นตอนง่ายๆ)
1. เปิดโปรแกรม **XAMPP Control Panel** แล้วกด **Start** ที่ช่อง **MySQL** (และกด Start ที่ **Apache** หากต้องการเปิดดูตารางใน phpMyAdmin)
2. ดับเบิลคลิกไฟล์ `start-writespace.bat` ในโฟลเดอร์หลัก `c:\project newX\`
3. เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` ได้เลยครับ

*(หากตั้งรหัสผ่าน MySQL ใน XAMPP ไว้ สามารถแก้ได้ที่ไฟล์ `backend/.env`)*
