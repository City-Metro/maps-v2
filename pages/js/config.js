export const MAPS_API = 'https://maps-api.citymetro.xyz'; // City Metro Maps Worker
export const TRANSIT = MAPS_API + '/api/maps/transit';     // read-only proxy to the existing trip planner
export const CLASSES = { // w = pixel width at zoom 1, c = fill, e = casing, ft = drive speed
  freeway:{n:'Freeway / Interstate',w:16,c:'#F6C667',e:'#C9902B',s:65},highway:{n:'Highway',w:13,c:'#FBE3A0',e:'#D1A64A',s:55},
  arterial:{n:'Arterial (6 lane)',w:12,c:'#FFFFFF',e:'#B9BFC9',s:40},street4:{n:'Street (4 lane)',w:9,c:'#FFFFFF',e:'#C4C9D1',s:35},
  street2:{n:'Street (2 lane)',w:6,c:'#FFFFFF',e:'#CDD1D8',s:25},service:{n:'Service road',w:4,c:'#F4F5F7',e:'#D5D8DE',s:15},path:{n:'Path / trail',w:2.5,c:'#BFE3B4',e:'#9CC890',s:5}
};
export const CATS = { food:['#F59E0B','Food & drink'], shop:['#3B82F6','Shopping'], service:['#8B5CF6','Services'], health:['#EF4444','Health'], park:['#22C55E','Parks'], lodging:['#EC4899','Lodging'], transit:['#0EA5E9','Transit'], other:['#6B7280','Other'] };
