"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const sections = [
  {
    fa: ["۱. پذیرش شرایط", "با ایجاد حساب کاربری یا استفاده از خدمات RPCRAFT، موافقت می‌کنید که این شرایط را مطالعه کرده و رعایت کنید. در صورت عدم موافقت، از خدمات سایت استفاده نکنید."],
    en: ["1. Acceptance of Terms", "By creating an account or using RPCRAFT services, you agree to read and comply with these terms. If you do not agree, please do not use the website."]
  },
  {
    fa: ["۲. حساب کاربری و امنیت", "اطلاعات ثبت‌نام باید صحیح و متعلق به خودتان باشد. مسئولیت حفظ امنیت رمز عبور و فعالیت‌های انجام‌شده از طریق حساب بر عهده شماست. ایجاد حساب با اطلاعات جعلی، جعل هویت یا سوءاستفاده از حساب دیگران ممنوع است."],
    en: ["2. Account and Security", "Your registration information must be accurate and belong to you. You are responsible for keeping your password secure and for all activity through your account. Creating accounts with false information, impersonation, or misuse of another person's account is prohibited."]
  },
  {
    fa: ["۳. انتشار و فروش پلاگین", "سازندگان مسئول مالکیت، مجوز انتشار، صحت توضیحات، سازگاری و امنیت فایل‌های ارسالی خود هستند. انتشار بدافزار، فایل مخرب، محتوای سرقت‌شده یا اطلاعات گمراه‌کننده ممنوع است. RPCRAFT می‌تواند محتوای ناقض قوانین را بررسی، محدود یا حذف کند."],
    en: ["3. Plugin Publishing and Sales", "Creators are responsible for ownership, distribution licenses, accurate descriptions, compatibility, and the security of submitted files. Malware, harmful files, stolen content, and misleading information are prohibited. RPCRAFT may review, restrict, or remove content that violates these terms."]
  },
  {
    fa: ["۴. خرید، پرداخت و بازپرداخت", "پیش از خرید، توضیحات محصول، نسخه، سازگاری و شرایط ارائه‌شده را بررسی کنید. شرایط پرداخت، سهم فروشنده، لغو سفارش و بازپرداخت باید مطابق مقررات منتشرشده فروشگاه و قوانین قابل اجرا باشد. هیچ تضمین بازپرداختی خارج از این شرایط ایجاد نمی‌شود."],
    en: ["4. Purchases, Payments, and Refunds", "Before purchasing, review the product description, version, compatibility, and listed conditions. Payments, seller commissions, order cancellations, and refunds are governed by the marketplace's published policies and applicable laws. No refund guarantee exists beyond those conditions."]
  },
  {
    fa: ["۵. استفاده مجاز", "استفاده از سایت برای کلاهبرداری، فریب کاربران، دسترسی غیرمجاز، اختلال در سرویس، دور زدن محدودیت‌های امنیتی، انتشار اسپم یا نقض حقوق اشخاص دیگر ممنوع است."],
    en: ["5. Acceptable Use", "You may not use the website for fraud, deceiving users, unauthorized access, disrupting services, bypassing security restrictions, distributing spam, or violating the rights of others."]
  },
  {
    fa: ["۶. مالکیت فکری", "حقوق محتوای اختصاصی، نام تجاری، طراحی و نرم‌افزارهای RPCRAFT متعلق به صاحبان قانونی آن‌هاست. حقوق پلاگین‌ها و محتوای منتشرشده توسط سازندگان نیز تابع مالکیت و مجوز اعلام‌شده توسط همان سازندگان است."],
    en: ["6. Intellectual Property", "Rights to RPCRAFT's original content, trademarks, design, and software belong to their respective legal owners. Rights to plugins and content published by creators remain subject to their ownership and stated licenses."]
  },
  {
    fa: ["۷. تعلیق و محدودسازی حساب", "در صورت نقض این شرایط، تهدید امنیت کاربران یا سوءاستفاده از خدمات، RPCRAFT می‌تواند پس از بررسی متناسب با مورد، دسترسی یا امکانات حساب را محدود یا تعلیق کند."],
    en: ["7. Account Suspension and Restrictions", "If these terms are violated, user security is threatened, or services are abused, RPCRAFT may, after an appropriate review, restrict or suspend account access or features."]
  },
  {
    fa: ["۸. تغییر شرایط", "این شرایط ممکن است برای هماهنگی با تغییرات خدمات یا الزامات قانونی به‌روزرسانی شوند. نسخه جدید از زمان انتشار در همین صفحه قابل مشاهده خواهد بود."],
    en: ["8. Changes to These Terms", "These terms may be updated to reflect service changes or legal requirements. The updated version will be available on this page from the time it is published."]
  },
  {
    fa: ["۹. ارتباط با پشتیبانی", "برای پرسش، گزارش تخلف یا پیگیری مسائل مربوط به حساب و محصولات، از مرکز پشتیبانی RPCRAFT استفاده کنید."],
    en: ["9. Contact Support", "For questions, violation reports, or issues concerning your account and products, please use the RPCRAFT Support Center."]
  }
];

export default function TermsPage() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language]);

  const fa = language === "fa";

  return (
    <main dir={fa ? "rtl" : "ltr"} className="min-h-screen bg-[#0c0916] px-4 py-10 text-white md:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="text-sm text-purple-300 hover:text-white">
              {fa ? "← بازگشت به فروشگاه" : "← Back to Store"}
            </Link>
            <button onClick={() => setLanguage(fa ? "en" : "fa")} className="language-toggle">
              {fa ? "EN" : "FA"}
            </button>
          </div>
          <div className="mt-6 rounded-2xl border border-purple-400/20 bg-purple-500/[0.07] p-6 md:p-8">
            <p className="text-sm font-semibold tracking-widest text-purple-300">RPCRAFT MARKETPLACE</p>
            <h1 className="mt-3 text-3xl font-bold md:text-4xl">
              {fa ? "قوانین و شرایط استفاده" : "Terms and Conditions"}
            </h1>
            <p className="mt-4 text-sm leading-8 text-gray-300">
              {fa
                ? "این صفحه شرایط استفاده از حساب کاربری، خدمات فروشگاه و انتشار محصولات در RPCRAFT را توضیح می‌دهد."
                : "This page explains the terms governing accounts, marketplace services, and product publishing on RPCRAFT."}
            </p>
          </div>
        </header>

        <div className="space-y-4">
          {sections.map((section, index) => (
            <section key={index} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 md:p-6">
              <h2 className="text-lg font-bold text-purple-200">{fa ? section.fa[0] : section.en[0]}</h2>
              <p className="mt-3 text-sm leading-8 text-gray-300">{fa ? section.fa[1] : section.en[1]}</p>
            </section>
          ))}
        </div>

        <footer className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-7 text-gray-400">
          {fa
            ? "در صورت وجود تعارض میان این متن و قوانین آمره قابل اجرا، قوانین آمره بر این متن اولویت دارند."
            : "If these terms conflict with applicable mandatory laws, those laws shall take precedence."}
          <div className="mt-4">
            <Link href="/support" className="text-purple-300 hover:text-white">
              {fa ? "ارتباط با پشتیبانی" : "Contact Support"}
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
