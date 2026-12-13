# نقل PortfolioGenie من واكا اب لـ Supabase + Vercel

الفولدر ده فيه نسخة الموقع الجديدة. الصفحات والتصميم زي ما هم بالظبط. اللي اتغير بس المكتبة اللي كانت بتكلم سيرفرات واكا اب (`src/lib`)، وبقت بتكلم:
- **Supabase**: الداتابيز، وتسجيل الدخول، والصور والملفات.
- **Vercel**: استضافة الموقع، والـ AI، وعمل ملفات الـ PDF.
- **Gemini** من جوجل: بدل الـ AI بتاع واكا اب.

> المهم: نسخة واكا اب اللي نزّلتيها (`PortfolioGenie-whacka-export`) ما تمسحيهاش لحد ما الموقع الجديد يشتغل وتتأكدي منه.

---

## 0) جهّزي جهازك (مرة واحدة بس)
- نزّلي **Node.js** نسخة LTS من https://nodejs.org وسطّبيه.
- افتحي الفولدر ده في VS Code، وافتحي التيرمنال (Terminal → New Terminal).

## 1) اعملي مشروع Supabase
1. ادخلي https://supabase.com → **New project**. اختاري اسم وباسورد للداتابيز وأقرب Region (مثلًا Frankfurt).
2. من القايمة الشمال: **SQL Editor** → **New query**. انسخي كل اللي في الملف `supabase/schema.sql` والزقيه، ودوسي **Run**. المفروض تظهر Success.
3. من **Authentication → Sign In / Providers**:
   - سيبي **Email** شغال، لأن تسجيل الدخول باليوزرنيم بيستخدمه من جوه.
   - اقفلي **Allow new users to sign up**. حسابات الموقع الجديدة بتتعمل عن طريق السيرفر بتاعنا، والقفل ده بيمنع أي حد يعمل حساب من برّه الموقع.
4. هاتي الحاجات دي من **Project Settings → API Keys** (أو زرار **Connect** فوق):
   - **Project URL**: شكله `https://xxxx.supabase.co`
   - **Publishable key** (أو anon key)
   - **Secret key** (أو service_role key). ده سري جدًا: ما يتحطش في الكود، ولا في GitHub، ولا يتبعت لحد.

## 2) هاتي مفتاح Gemini (مجاني)
ادخلي https://aistudio.google.com/apikey → **Create API key** وانسخيه.

## 3) اعملي ملف `.env`
انسخي الملف `.env.example` في نفس الفولدر وسمّي النسخة `.env`، واملي القيم:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=المفتاح الـ publishable
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=المفتاح الـ secret
OWNER_HANDLE=rahaf_ahmed
GEMINI_API_KEY=مفتاح جيميناي
```
`OWNER_HANDLE` هو اليوزرنيم اللي هيبقى صاحب الموقع، وهو بس اللي بيشوف "Manage people" ويقدر يغيّر باسوردات اليوزرز. لو عايزة يوزرنيم تاني غير `rahaf_ahmed` اكتبيه هنا، ولو مش موجود السكريبت هيعمله.

## 4) انقلي الداتا والصور واليوزرز
في التيرمنال، جوه فولدر المشروع:
```
npm install
npm run import-data -- "C:\Users\S E I F\Desktop\Rahaf\PortfolioGenie\PortfolioGenie-whacka-export"
```
السكريبت ده بيعمل كذا حاجة:
- بيعمل الـ 7 يوزرز **بنفس الـ IDs**، فكل بورتفوليو ورسالة بتفضل مربوطة بصاحبها.
- بيرفع كل الصور والـ PDFs على Supabase، وبيغيّر اللينكات اللي في الداتا عشان تشاور على Supabase بدل whacka.app.
- بيعمل ملف اسمه **`new-passwords.csv`** فيه باسورد مؤقت لكل يوزر، لأن واكا اب ما صدّرش الباسوردات. ابعتي لكل واحد الباسورد بتاعه.

ملحوظة: اللي كانوا داخلين بحساب واكا اب (مش يوزرنيم) بقى ليهم يوزرنيم من أول الإيميل: `amanydrweesh9` و`7alaosama99`.

لو حصل أي مشكلة في النص، تقدري تشغّلي الأمر تاني عادي، وهو هيتخطى اللي اتعمل قبل كده.

## 5) ارفعي الموقع على Vercel
**الطريقة الأسهل، عن طريق GitHub:**
1. اعملي Repository جديد على GitHub وارفعي عليه فولدر المشروع. ملف `.gitignore` موجود، فهو مش هيرفع `.env` ولا `node_modules`.
2. ادخلي https://vercel.com → **Add New → Project** → اختاري الـ repo.
3. قبل ما تدوسي Deploy، افتحي **Environment Variables** وضيفي نفس الأسماء والقيم اللي في `.env`، كل سطر لوحده:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_HANDLE`, `GEMINI_API_KEY`
4. دوسي **Deploy**.
5. بعد ما يخلص، انسخي لينك الموقع (مثلًا `https://portfoliogenie.vercel.app`). ضيفيه كمتغير اسمه `VITE_APP_URL`، وبعدين من **Deployments** دوسي **Redeploy**. ده عشان لينكات الرسايل والـ QR تبقى صح.

## 6) اتأكدي إن كل حاجة شغالة
- [ ] الصفحة الرئيسية والـ Templates بيفتحوا.
- [ ] Log in بيوزرنيم من `new-passwords.csv`.
- [ ] الـ Dashboard بيظهر فيه البورتفوليوهات القديمة.
- [ ] الـ Explore بيظهر فيه الـ 4 بورتفوليوهات المنشورة، وصورها ظاهرة.
- [ ] لينك بورتفوليو منشور `#/p/...` بيفتح من غير تسجيل دخول.
- [ ] Review: ارفعي PDF وشوفي التقييم (ده بيستخدم Gemini).
- [ ] في الـ Builder: Download PDF بينزّل ملف.
- [ ] إنشاء حساب جديد من Create an account.
- [ ] ابعتي رسالة من صفحة بورتفوليو، وشوفيها في Dashboard صاحبه.
- [ ] ادخلي بحساب الـ OWNER_HANDLE: هتلاقي "Manage people" في الـ Dashboard، ومنه تقدري تغيّري باسورد أي حد.

---

## حاجات اتغيرت (لازم تبقي عارفاها)
- **الباسوردات:** كل الناس هتدخل بالباسورد المؤقت. نسيان الباسورد بيتحل زي الأول، صاحب الموقع بيغيّره من Manage people.
- **لينكات الدعوة** (invite links) في Manage people مش موجودة. بدلها تعملي الحساب على طول بزرار Add.
- **إيميلات الرسايل (اختياري):** الرسايل بتتحفظ وتظهر في الـ Dashboard عادي. لو عايزة كمان إيميل يوصل لما حد يبعت رسالة، اعملي حساب على https://resend.com وضيفي `RESEND_API_KEY` في Vercel.
- **عمل لوجو بالـ AI** (في خطوة Branding): ممكن يحتاج تفعيل billing في Google AI Studio، لأن موديلات الصور مش دايمًا في الخطة المجانية. لو مش متفعّل هيطلع للمستخدم رسالة إن الحد خلص، وباقي الموقع شغال عادي.
- **QR codes أو لينكات قديمة** بتشاور على `whacka.app` هتقف بعد 16 ديسمبر. اعملي QR جديد من الموقع الجديد.

## لو حاجة ما اشتغلتش
- **رسالة "AI is not set up":** `GEMINI_API_KEY` مش متضاف في Vercel، أو اتضاف من غير Redeploy.
- **مش عارفة تعملي Log in:** اتأكدي إن السكريبت خلص، وإن الـ Email provider شغال في Supabase.
- **الـ PDF مش بينزل:** افتحي Vercel → المشروع → **Logs** وشوفي الغلط بتاع `/api/pdf`.
- **السكريبت قال "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be in .env":** الملف لازم يكون اسمه `.env` بالظبط، ويكون جوه فولدر المشروع.
