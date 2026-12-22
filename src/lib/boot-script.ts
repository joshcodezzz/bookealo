import { SUNRISE, SUNSET, skyLinear } from "@/lib/sky";

/** Un color de cielo cada media hora: 48 pasos × 4 colores, en 1,1 KB de texto. */
const STEP = 30;

const byte = (v: number) =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
    .toString(16)
    .padStart(2, "0");

const TABLE = Array.from({ length: 1440 / STEP }, (_, i) =>
  // cenit, medio, bajo, horizonte
  [...skyLinear(i * STEP + STEP / 2)].reverse().map((rgb) => rgb.map(byte).join("")).join(""),
).join("");

/**
 * Corre en <head> antes del primer cuadro. Las páginas son estáticas y no saben qué hora es, así que
 * aquí se decide el modo (día o noche en Panamá, salvo que la persona haya elegido otro), se pintan
 * los colores del cielo de este momento y se marca si hay sesión para no mostrar «Entrar» de más.
 */
export const BOOT_SCRIPT = `(function(){try{var d=document.documentElement,n=new Date(Date.now()-18e6),m=n.getUTCHours()*60+n.getUTCMinutes(),t="${TABLE}",i=(m/${STEP}|0)*24,s=["z","m","l","h"];for(var k=0;k<4;k++)d.style.setProperty("--sky-"+s[k],"#"+t.substr(i+k*6,6));var p=null;try{p=localStorage.getItem("bk-theme")}catch(e){}if(p==="light"||(p!=="dark"&&m>=${SUNRISE}&&m<${SUNSET})){d.dataset.theme="light";var c=document.querySelector('meta[name="theme-color"]');c&&c.setAttribute("content","#f6f9fc")}if(/(?:^|; )sb-[^=]*-auth-token/.test(document.cookie))d.dataset.member=""}catch(e){}})()`;
