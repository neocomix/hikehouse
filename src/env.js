// 실제 날씨·해 위치 (Open-Meteo: 무료, 키 없음)
export const MOUNTAINS = [
  { id: 'bukhan', name: '북한산', lat: 37.6586, lon: 126.9779 },
  { id: 'gwanak', name: '관악산', lat: 37.4448, lon: 126.9637 },
  { id: 'jiri', name: '지리산', lat: 35.3370, lon: 127.7306 },
  { id: 'seorak', name: '설악산', lat: 38.1194, lon: 128.4656 },
  { id: 'halla', name: '한라산', lat: 33.3617, lon: 126.5292 },
  { id: 'gwangdeok', name: '광교산', lat: 37.3216, lon: 127.0356 },
];
export const env = { sun: 0.5, code: 0, temp: null, mountain: MOUNTAINS[0], label: '' };
const WX = { 0: '맑음', 1: '대체로 맑음', 2: '구름 조금', 3: '흐림', 45: '안개', 48: '안개', 51: '이슬비', 53: '이슬비', 55: '이슬비', 61: '비', 63: '비', 65: '큰비', 71: '눈', 73: '눈', 75: '큰눈', 80: '소나기', 81: '소나기', 82: '소나기', 95: '뇌우' };
let sunrise = 6.8, sunset = 17.4;
function calcSun() {
  const d = new Date(); const h = d.getHours() + d.getMinutes() / 60;
  if (h < sunrise - 0.5 || h > sunset + 0.5) env.sun = -0.6;
  else if (h < sunrise + 0.6 || h > sunset - 0.6) env.sun = 0.02;
  else { const mid = (sunrise + sunset) / 2; env.sun = 1 - Math.abs(h - mid) / ((sunset - sunrise) / 2); env.sun = Math.max(0.12, env.sun); }
}
export async function loadWeather(m = env.mountain) {
  env.mountain = m; calcSun();
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${m.lat}&longitude=${m.lon}&current=temperature_2m,weather_code&daily=sunrise,sunset&timezone=Asia%2FSeoul&forecast_days=1`);
    const j = await r.json();
    env.code = j.current.weather_code; env.temp = Math.round(j.current.temperature_2m);
    const p = s => { const t = new Date(s); return t.getHours() + t.getMinutes() / 60; };
    sunrise = p(j.daily.sunrise[0]); sunset = p(j.daily.sunset[0]); calcSun();
  } catch { /* 오프라인이면 시간만 반영 */ }
  env.label = `${m.name} ${env.temp ?? '-'}° ${WX[env.code] || ''}`;
  return env;
}
setInterval(calcSun, 60000);
