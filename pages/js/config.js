export const MAPS_API = 'https://maps-api.citymetro.xyz'; // City Metro Maps Worker
export const TRANSIT = MAPS_API + '/api/maps/transit';     // read-only proxy to the existing trip planner
export const CLASSES = { // w = pixel width at zoom 1, c = fill, e = casing, ft = drive speed
  freeway:{n:'Freeway / Interstate',w:16,c:'#FFCF70',e:'#E0A63A',s:65},highway:{n:'Highway',w:13,c:'#FFE3A3',e:'#E3B95C',s:55},
  arterial:{n:'Arterial (6 lane)',w:12,c:'#FFFFFF',e:'#D4D6DB',s:40},street4:{n:'Street (4 lane)',w:9,c:'#FFFFFF',e:'#DADCE0',s:35},
  street2:{n:'Street (2 lane)',w:6,c:'#FFFFFF',e:'#E0E2E6',s:25},service:{n:'Service road',w:4,c:'#FAFAFA',e:'#E4E5E8',s:15},path:{n:'Path / trail',w:2.5,c:'#BFE3B4',e:'#9CC890',s:5}
};
export const CATS = { food:['#F59E0B','Food & drink'], shop:['#3B82F6','Shopping'], service:['#8B5CF6','Services'], health:['#EF4444','Health'], park:['#22C55E','Parks'], lodging:['#EC4899','Lodging'], transit:['#0EA5E9','Transit'], other:['#6B7280','Other'] };
// Line badge images live on the main City Metro site: https://citymetro.xyz/img/a.svg, b.svg, ... (line id, lowercase).
export const LINE_IMG = id => `https://citymetro.xyz/img/${encodeURIComponent(String(id).toLowerCase())}.svg`;

const DK = { freeway:['#C48F3C','#8A6224'], highway:['#A98443','#6F5424'], arterial:['#566074','#2F384A'], street4:['#4A5468','#2C3547'], street2:['#414B5F','#293244'], service:['#394255','#252D3D'], path:['#2F6B4C','#214A35'] };
export const DARK = Object.fromEntries(Object.entries(CLASSES).map(([k, v]) => [k, { ...v, c: DK[k][0], e: DK[k][1] }]));
