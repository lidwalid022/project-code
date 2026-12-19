# Database (ฐานข้อมูล MySQL ผ่าน XAMPP)

โฟลเดอร์นี้เก็บโครงสร้างฐานข้อมูลของร้าน **WriteSpace Note & Co.**

- `schema.sql` — โครงสร้างตารางทั้งหมด **15 ตาราง** ในฐานข้อมูลชื่อ `writespace_db`
- ระบบหลังบ้าน (`backend/server.js`) จะสร้างฐานข้อมูล `writespace_db` และตารางทั้งหมดให้อัตโนมัติตอนเปิดใช้งานครั้งแรก
- สามารถเปิดดูข้อมูลทุกตารางเป็นรูปแบบตารางได้ที่ **phpMyAdmin** (`http://localhost/phpmyadmin`) หลังจากกด Start `Apache` และ `MySQL` ใน XAMPP ครับ
