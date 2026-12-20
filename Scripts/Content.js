'use strict';
/* Everything that is content or measurement: texts, file names, positions, shapes.
   Change words and numbers here; the other files only play them. */

/* ---------- the story: resting points, counted in screens from the top ---------- */
const STEPS = [0, 2, 4.4, 6.8, 8.6, 10, 11, 12, 14, 15];
const FRONT = 4, CARD = 5, LAST_CARD = 7, SUNSET = 8, FLOORS = 9;
const OPENING_MS = [1500, 1500, 3500, 3500];      // time of each opening move
const FRONT_TO_CARDS_MS = 2200, CARDS_TO_SUNSET_MS = 3960, SUNSET_REST_MS = 1000;

/* ---------- pictures and their place in the original wide shots ---------- */
const AERIAL_SHOT = { wide: 1920, high: 1080, left: 650, width: 738 };
const BIRD_SHOT = { wide: 1884, high: 1096, left: 560, width: 820 };
const BIRD_MATCH = { scale: 1.022, x: -4, y: -20 };                  // lines the end of the aerial move up with the start of the bird move
const SUNSET_SHOT = { wide: 4096, high: 2286, left: 1250, width: 1670, centre: 2083 };
const DAY_TO_SUNSET = { size: 2048, scaleX: 1.16, scaleY: 1.14, x: 858, y: -6 };   // places the day picture exactly over the sunset picture
const TOWER_IN_SUNSET = { x: 1515.52, y: 0, width: 1081.344, height: 1394.152, pixelsX: 1056, pixelsY: 1360 };

const CARDS = [
  { file: 'Image 9-Day', ratio: 1100 / 1376, title: 'An elegant arrival', text: 'Sculpted balconies rise above a welcoming entrance, framed by the canopy of the street.' },
  { file: 'Image 5', ratio: 1, title: 'A calm beginning', text: 'Mature greenery frames a facade of sculpted curves.' },
  { file: 'Image 2-Day', ratio: 1, title: 'Composed in the light', text: 'Soft daylight traces every curve of the facade, from podium to crown.' }
];

/* ---------- floors: each row is one edge, [slope left, height left, slope right, height right]; two edges make a floor ---------- */
const FLOOR_LEFT = 1626, FLOOR_RIGHT = 2498;
const FLOOR_EDGES = [
  [-0.5556, 1187, 0.8207, -1677],
  [-0.5121, 1200.4, 0.7145, -1349.7],
  [-0.4966, 1235.6, 0.6852, -1221.5],
  [-0.4291, 1194.7, 0.6013, -948.8],
  [-0.408, 1195.9, 0.5863, -871.7],
  [-0.3978, 1245.8, 0.5462, -719.7],
  [-0.3653, 1220.9, 0.5385, -658.6],
  [-0.3754, 1310.2, 0.5089, -528.5],
  [-0.3502, 1306.5, 0.499, -460.7],
  [-0.3404, 1355.9, 0.4498, -288.9],
  [-0.316, 1345.9, 0.4424, -232.2],
  [-0.2907, 1368.6, 0.3887, -45.6],
  [-0.2882, 1400.4, 0.3819, 9.2],
  [-0.2671, 1430.3, 0.3801, 80.8],
  [-0.242, 1417.8, 0.3565, 174.6],
  [-0.2202, 1446.3, 0.345, 268.8],
  [-0.1968, 1432.7, 0.3331, 329.6],
  [-0.1994, 1508.2, 0.2999, 470.4],
  [-0.1832, 1506.7, 0.2916, 517.8],
  [-0.1737, 1561.5, 0.2514, 676.1]
];
const FLOOR_HINT = 'Tap a floor to open its plans';

/* ---------- apartments ---------- */
const LEVEL = 'Level 01';
const PLAN_3D = { width: 2048, height: 1536, pixels: 1200, x: 1005, y: 733, tiltX: 3, tiltY: 7, depth: 1500, tiltedWidth: 2084 };
const TYPES = {
  '1BR': { name: 'Single Bedroom Apartment', rooms: [['Living room', 24], ['Kitchen', 9.5], ['Bedroom', 15.8], ['Bathroom', 5.6], ['Balcony', 7.2]] },
  '2BR': { name: 'Two-Bedroom Apartment', rooms: [['Living room', 28.5], ['Kitchen', 12], ['Master bedroom', 18.2], ['Bedroom 2', 14.6], ['Bathroom', 6.2], ['Balcony', 9.8]] },
  'SMBR': { name: 'Studio-Master Bedroom Apartment', rooms: [['Living and sleeping', 26], ['Kitchenette', 6], ['Bathroom', 5], ['Balcony', 6.5]] }
};
const APARTMENTS = [
  { number: 1, type: '2BR', shape: '1662,294 1727,332 1726,339 1704,349 1703,352 1839,429 1846,436 1841,443 1712,537 1703,539 1494,419 1491,414 1497,407' },
  { number: 2, type: 'SMBR', shape: '1433,134 1629,238 1628,245 1529,314 1518,314 1347,224 1348,217 1389,194 1369,181 1368,173' },
  { number: 3, type: 'SMBR', shape: '1338,223 1503,311 1514,320 1512,324 1378,411 1370,411 1344,396 1174,299 1168,292 1171,287 1244,243 1250,243 1278,257' },
  { number: 4, type: '1BR', shape: '1486,415 1689,532 1699,541 1674,563 1536,665 1529,667 1345,553 1319,536 1316,531 1320,525' },
  { number: 5, type: '2BR', shape: '1124,353 1294,451 1302,459 1292,469 1113,591 1102,591 926,481 924,477 927,472' },
  { number: 6, type: '1BR', shape: '1312,533 1485,641 1519,663 1522,668 1519,673 1346,802 1340,803 1141,674 1130,664 1132,660' },
  { number: 7, type: 'SMBR', shape: '1125,664 1377,830 1375,839 1290,899 1282,899 1240,872 1212,892 1173,920 1165,921 959,780 961,772' },
  { number: 8, type: 'SMBR', shape: '949,780 1153,919 1160,927 1158,932 1091,978 1136,1013 1138,1021 1042,1089 1035,1093 1029,1090 783,902 780,897 783,892' },
  { number: 9, type: '1BR', shape: '688,462 819,543 836,554 839,559 833,566 635,693 628,696 623,694 479,595 472,587 479,580' },
  { number: 10, type: '1BR', shape: '533,371 678,452 682,458 667,470 475,582 468,585 462,583 332,500 326,493 338,483' },
  { number: 11, type: '2BR', shape: '742,871 1053,1107 1096,1143 1092,1149 889,1293 883,1293 844,1259 787,1209 727,1249 721,1249 532,1083 534,1078 721,948 684,922 680,915 689,906' },
  { number: 12, type: '2BR', shape: '500,701 735,866 738,871 729,880 676,915 716,944 717,951 538,1076 531,1081 525,1081 262,867 255,858 257,854' },
  { number: 13, type: '2BR', shape: '261,532 487,686 496,695 493,701 261,849 254,854 247,854 93,732 94,725 140,697 80,649 76,643 78,639' }
];

/* ---------- interiors ---------- */
const INTERIORS = [
  { file: 'Interior-LivingRoom+Kitchen 01', room: 'Living & Kitchen', text: 'Where the day begins.' },
  { file: 'Interior-LivingRoom+Kitchen 02', room: 'Living & Kitchen', text: 'Made for gathering.' },
  { file: 'Interior-Bedroom 01', room: 'Bedroom', text: 'A calm of your own.' },
  { file: 'Interior-Bedroom 02', room: 'Bedroom', text: 'Unhurried mornings.' },
  { file: 'Interior-Bedroom 03', room: 'Bedroom', text: 'Stillness above the city.' },
  { file: 'Interior-LivingRoom+Terrace 01', room: 'Living & Terrace', text: 'Room to breathe.' },
  { file: 'Interior-LivingRoom+Terrace 02', room: 'Living & Terrace', text: 'Evenings, shared.' },
  { file: 'Interior-LivingRoom+Terrace 03', room: 'Living & Terrace', text: 'This is the view.' }
];

/* ---------- video chapters after the interiors ----------
   move: the video that brings you in (its "Reverse" twin takes you back). loop: plays while you rest. still: shown until the loop runs.
   poster: the same for a chapter without a still, only seen when the loop is late or the phone refuses videos.
   view: which part of the wide shot is in the middle, in percent. left/width: the part of the wide shot (1928 x 1072) the phone file holds. */
const CHAPTERS = [
  { move: 'Interior to Balcony Transition - 1s', moveCut: { left: 598, width: 732 }, loop: 'Terrace Camera 01 - Web', poster: true, loopCut: { left: 598, width: 732 }, view: 50, text: 'Where we meet the people we love', rest: 1100 },
  { move: 'Terrace to Playarea Transition - 36f', moveCut: { left: 598, width: 878 }, loop: 'CAM-Play Area - Web', poster: true, loopCut: { left: 744, width: 732 }, view: 62, text: 'Where all your family have a place', rest: 600 },
  { move: 'CAM-Play area up to building transition - 1s', moveCut: { left: 462, width: 1014 }, still: 'Image 10-HD', stillCut: { left: 664, width: 1040 }, view: 39, text: 'Where every evening turns to gold', dark: true, rest: 600 },
  { move: 'CAM-Up to building to retail transition - 1s', moveCut: { left: 462, width: 1160 }, still: 'Image 8-HD', stillCut: { left: 1274, width: 1038 }, loop: 'CAM-Retail - Web', loopCut: { left: 890, width: 732 }, view: 74, text: 'Where everything you need is downstairs', dark: true, rest: 600 },
  { move: 'CAM-Retail to building zoom out transition - 1s', moveCut: { left: 548, width: 1074 }, still: 'Image 7-HD', stillCut: { left: 786, width: 1040 }, loop: 'CAM-Building Sunset - Web', loopCut: { left: 548, width: 732 }, view: 46, text: 'Where the city comes together', rest: 600 },
  { move: 'CAM-Sunset to night transition - 36f', moveCut: { left: 548, width: 782 }, still: 'Image 17-HD', stillCut: { left: 856, width: 1038 }, loop: 'CAM-Night View - Web', loopCut: { left: 598, width: 732 }, view: 50, text: 'Where the night comes alive', rest: 1100 }
];
const VIDEO_SHOT = { wide: 1928, high: 1072 }, STILL_SHOT = { wide: 2752, high: 1536 };
