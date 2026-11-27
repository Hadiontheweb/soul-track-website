import Script from "next/script";

const INLINE = `(()=>{const media=window.matchMedia("(prefers-color-scheme: dark)");const apply=()=>document.documentElement.classList.toggle("dark",media.matches);apply();media.addEventListener("change",apply)})()`;

export default function ThemeScript() {
  return (
    // This runs in the root layout before hydration to prevent a theme flash.
    // eslint-disable-next-line @next/next/no-before-interactive-script-outside-document
    <Script id="system-color-scheme" strategy="beforeInteractive">
      {INLINE}
    </Script>
  );
}
