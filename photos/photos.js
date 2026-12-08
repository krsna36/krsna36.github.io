/* Your photographs, in the order they appear in the Photography gallery.

     src      the small copy shown in the grid (photos/thumbs/, 720 px wide)
     full     the large copy shown when someone taps it (photos/, 1600 px on the long side)
     w, h     the small copy's size in pixels, so the page doesn't jump while photos load
     alt      what the photo shows, for people using screen readers
     caption  a few words about it (optional; shown under the photo)
     place    where it was taken (optional; shown after the caption)

   To add a photo, make both copies (JPEG, metadata removed) and add a line below.
   Your untouched originals live in photos/originals/, which is never published.
   The portrait on the home page is separate: photos/portrait.jpg. */
window.PHOTOS = [
  { src: "photos/thumbs/p01.jpg", full: "photos/p01.jpg", w: 619, h: 1100, alt: "An ornate palace lit with golden lights against a deep blue evening sky" },
  { src: "photos/thumbs/p02.jpg", full: "photos/p02.jpg", w: 720, h: 960, alt: "Tents at night beneath a snow-covered peak" },
  { src: "photos/thumbs/p03.jpg", full: "photos/p03.jpg", w: 619, h: 1100, alt: "A person sitting on top of a dome, silhouetted against the setting sun" },
  { src: "photos/thumbs/p04.jpg", full: "photos/p04.jpg", w: 720, h: 960, alt: "Yellow wildflowers in a mountain meadow" },
  { src: "photos/thumbs/p05.jpg", full: "photos/p05.jpg", w: 720, h: 1080, alt: "A boat on an orange sea at sunrise" },
  { src: "photos/thumbs/p06.jpg", full: "photos/p06.jpg", w: 720, h: 917, alt: "Intricately carved stone figures on a temple wall" },
  { src: "photos/thumbs/p07.jpg", full: "photos/p07.jpg", w: 720, h: 960, alt: "A river winding down a cloudy mountain valley" },
  { src: "photos/thumbs/p08.jpg", full: "photos/p08.jpg", w: 720, h: 837, alt: "The moon through dark leaves against a blue night sky" },
  { src: "photos/thumbs/p09.jpg", full: "photos/p09.jpg", w: 720, h: 959, alt: "A deer on a forest path at night" },
  { src: "photos/thumbs/p10.jpg", full: "photos/p10.jpg", w: 720, h: 960, alt: "Boots resting on a lake shore, with clouded mountains beyond" },
  { src: "photos/thumbs/p11.jpg", full: "photos/p11.jpg", w: 619, h: 1100, alt: "A calico cat lying on its side, looking at the camera" },
  { src: "photos/thumbs/p12.jpg", full: "photos/p12.jpg", w: 720, h: 324, alt: "An illuminated arched bridge reflected in water at night" },
  { src: "photos/thumbs/p13.jpg", full: "photos/p13.jpg", w: 720, h: 405, alt: "Rolling green hills under heavy clouds, with a lone person in the distance" },
  { src: "photos/thumbs/p14.jpg", full: "photos/p14.jpg", w: 720, h: 405, alt: "A pillared stone corridor in an old temple" },
  { src: "photos/thumbs/p15.jpg", full: "photos/p15.jpg", w: 619, h: 1100, alt: "A domed building silhouetted against rippled orange clouds at sunset" },
  { src: "photos/thumbs/p16.jpg", full: "photos/p16.jpg", w: 508, h: 1100, alt: "Pine branches heavy with snow" },
  { src: "photos/thumbs/p17.jpg", full: "photos/p17.jpg", w: 720, h: 960, alt: "A hand holding a chocolate ice-cream cone on a city street" },
  { src: "photos/thumbs/p18.jpg", full: "photos/p18.jpg", w: 720, h: 960, alt: "Sunset over a lake, with a rocky shore and an overhanging tree" },
  { src: "photos/thumbs/p19.jpg", full: "photos/p19.jpg", w: 720, h: 939, alt: "Sheep resting on rocks in green grass" },
  { src: "photos/thumbs/p20.jpg", full: "photos/p20.jpg", w: 720, h: 405, alt: "A temple lit in red and green at night" },
  { src: "photos/thumbs/p21.jpg", full: "photos/p21.jpg", w: 619, h: 1100, alt: "A figure walking through a dark forest of tall trees" },
  { src: "photos/thumbs/p22.jpg", full: "photos/p22.jpg", w: 681, h: 1100, alt: "A pink mimosa flower among green leaves" },
  { src: "photos/thumbs/p23.jpg", full: "photos/p23.jpg", w: 720, h: 324, alt: "Silhouetted swings at dusk above a misty valley" },
  { src: "photos/thumbs/p24.jpg", full: "photos/p24.jpg", w: 720, h: 960, alt: "A marina with moored boats under scattered clouds" },
  { src: "photos/thumbs/p25.jpg", full: "photos/p25.jpg", w: 619, h: 1100, alt: "A muddy trail through dense green forest" },
  { src: "photos/thumbs/p26.jpg", full: "photos/p26.jpg", w: 720, h: 960, alt: "Stone steps climbing through a pine forest" },
  { src: "photos/thumbs/p27.jpg", full: "photos/p27.jpg", w: 720, h: 405, alt: "A lone tree silhouetted against a purple dusk sky" },
  { src: "photos/thumbs/p28.jpg", full: "photos/p28.jpg", w: 572, h: 1100, alt: "Waves on a quiet beach under a pale sky" },
  { src: "photos/thumbs/p29.jpg", full: "photos/p29.jpg", w: 720, h: 960, alt: "Sunlight on a lake, framed by trees and a sandy shore" },
  { src: "photos/thumbs/p30.jpg", full: "photos/p30.jpg", w: 496, h: 1100, alt: "A street of old buildings lit up at night, with cyclists" },
  { src: "photos/thumbs/p31.jpg", full: "photos/p31.jpg", w: 561, h: 1100, alt: "A glowing glass lamp hanging in a dark room" },
  { src: "photos/thumbs/p32.jpg", full: "photos/p32.jpg", w: 720, h: 855, alt: "Paddy fields and palm trees under a cloudy sky" },
  { src: "photos/thumbs/p33.jpg", full: "photos/p33.jpg", w: 720, h: 405, alt: "A stone sculpture looking out over green fields" },
  { src: "photos/thumbs/p34.jpg", full: "photos/p34.jpg", w: 720, h: 420, alt: "Concentric rings of golden light on a ceiling" },
  { src: "photos/thumbs/p35.jpg", full: "photos/p35.jpg", w: 720, h: 405, alt: "A city street at dusk under a pink sky" },
  { src: "photos/thumbs/p36.jpg", full: "photos/p36.jpg", w: 496, h: 1100, alt: "Glass skyscrapers beside a park" },
  { src: "photos/thumbs/p37.jpg", full: "photos/p37.jpg", w: 486, h: 1100, alt: "A lit-up street of old buildings at night" },
  { src: "photos/thumbs/p38.jpg", full: "photos/p38.jpg", w: 720, h: 405, alt: "A tall tower and city lights on a cloudy night" },
  { src: "photos/thumbs/p39.jpg", full: "photos/p39.jpg", w: 720, h: 405, alt: "Lights along a dark shoreline at night" },
];
