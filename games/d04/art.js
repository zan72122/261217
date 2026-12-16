'use strict';
/*
 * d04 こんせん でんわ ― 絵
 * 8 にんの キャラクター（中心 0,0、半径 72 の まるい絵に おさまる）と、
 * 「だれかの こえ」を かりた ときに 生える しるし（耳・ゆげ・はな …）。
 */
window.ART = (() => {
  const eyes2 = (x, y, rx = 6.5, ry = 8.5) =>
    `<ellipse cx="${-x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#2B2B2B"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#2B2B2B"/>` +
    `<circle cx="${-x + 2.2}" cy="${y - 3}" r="2.6" fill="#fff"/>` +
    `<circle cx="${x + 2.2}" cy="${y - 3}" r="2.6" fill="#fff"/>`;
  const cheeks = (x, y, r = 7) =>
    `<circle cx="${-x}" cy="${y}" r="${r}" fill="#FF8FA3" opacity=".45"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#FF8FA3" opacity=".45"/>`;
  const both = (s) => `<g>${s}</g><g transform="scale(-1,1)">${s}</g>`;

  /* ---------- キャラクター ---------- */
  const CH = {
    cat: {
      color: '#F4A259', bg: '#FFE6D5', eyeY: -2, mouthY: 20, top: -41, face: 18, hw: 54,
      art:
        both('<path d="M-46,-10 L-38,-64 L-6,-36 Z" fill="#F4A259" stroke="#C97834" stroke-width="3.5" stroke-linejoin="round"/>' +
             '<path d="M-37,-20 L-33,-50 L-16,-35 Z" fill="#FFB3C1"/>') +
        '<ellipse cx="0" cy="4" rx="54" ry="45" fill="#F4A259" stroke="#C97834" stroke-width="3.5"/>' +
        '<path d="M-12,-39 q3,9 0,15 M0,-41 q3,10 0,17 M12,-39 q3,9 0,15" stroke="#D9822B" stroke-width="4.5" stroke-linecap="round" fill="none"/>' +
        '<ellipse cx="0" cy="20" rx="23" ry="15" fill="#FFE8D2"/>' + cheeks(34, 14),
      eyes: eyes2(19, -2, 7, 9.5),
      mc: '<path d="M-10,18 q5,7 10,0 q5,7 10,0" stroke="#7A4A2A" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
      mo: '<path d="M-10,18 q10,22 20,0 Z" fill="#9E2F3F" stroke="#7A4A2A" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M-5,27 q5,6 10,0" fill="#F07C8E"/>',
      over: '<path d="M-5.5,10 L5.5,10 L0,16 Z" fill="#F07C8E" stroke="#C85A6C" stroke-width="1.5" stroke-linejoin="round"/>' +
            both('<path d="M-26,14 L-54,6 M-26,21 L-54,24" stroke="#7A4A2A" stroke-width="2.2" stroke-linecap="round"/>'),
    },
    kettle: {
      color: '#4FA3D9', bg: '#FFF6C8', eyeY: 12, mouthY: 29, top: -30, face: 26, hw: 50,
      art:
        '<path d="M-32,-24 C-32,-70 32,-70 32,-24" fill="none" stroke="#2F4858" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M40,12 C56,6 60,-8 66,-22 L75,-18 C70,2 64,26 42,34 Z" fill="#4FA3D9" stroke="#2E78A8" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M-36,-22 L36,-22 C48,-22 55,10 53,34 C51,50 40,55 0,55 C-40,55 -51,50 -53,34 C-55,10 -48,-22 -36,-22 Z" fill="#4FA3D9" stroke="#2E78A8" stroke-width="3.5"/>' +
        '<path d="M-38,-4 C-42,10 -42,24 -39,34" stroke="#BFE3F7" stroke-width="6" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="0" cy="-22" rx="37" ry="9" fill="#3A8CC4" stroke="#2E78A8" stroke-width="3"/>' +
        '<circle cx="0" cy="-34" r="7.5" fill="#2F4858"/>' + cheeks(30, 24, 7),
      eyes: eyes2(15, 12, 6, 8),
      mc: '<path d="M-7,27 q7,7 14,0" stroke="#1F3A4D" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
      mo: '<ellipse cx="0" cy="31" rx="8" ry="8" fill="#9E2F3F" stroke="#1F3A4D" stroke-width="2"/>',
      over: '',
    },
    dog: {
      color: '#B9864F', bg: '#E4F5D6', eyeY: -7, mouthY: 24, top: -41, face: 16, hw: 46,
      art:
        both('<ellipse cx="-44" cy="6" rx="15" ry="31" transform="rotate(18 -44 6)" fill="#8B5A3C" stroke="#6B4129" stroke-width="3"/>') +
        '<ellipse cx="0" cy="2" rx="46" ry="43" fill="#E8B886" stroke="#B9864F" stroke-width="3.5"/>' +
        '<ellipse cx="18" cy="-9" rx="15" ry="13" fill="#C98B55"/>' +
        '<ellipse cx="0" cy="21" rx="25" ry="18" fill="#FFF1DE"/>' + cheeks(32, 16, 6),
      eyes: eyes2(17, -7, 6.5, 8),
      mc: '<path d="M0,17 L0,22 M-10,23 q5,6 10,0 q5,6 10,0" stroke="#5A3A22" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
      mo: '<path d="M0,17 L0,21" stroke="#5A3A22" stroke-width="2.8"/>' +
          '<path d="M-11,22 q11,20 22,0 Z" fill="#9E2F3F" stroke="#5A3A22" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M-5,30 q5,9 10,0 Z" fill="#F07C8E"/>',
      over: '<ellipse cx="0" cy="11" rx="9.5" ry="7" fill="#2B2B2B"/><ellipse cx="-2.5" cy="9" rx="3" ry="2" fill="#fff" opacity=".7"/>',
    },
    pig: {
      color: '#F28CA6', bg: '#E2F4FF', eyeY: -10, mouthY: 35, top: -43, face: 13, hw: 47,
      art:
        both('<path d="M-42,-20 L-38,-54 L-14,-40 Z" fill="#F28CA6" stroke="#D86A88" stroke-width="3" stroke-linejoin="round"/>') +
        '<circle cx="0" cy="4" r="47" fill="#F9B4C4" stroke="#E07A95" stroke-width="3.5"/>' + cheeks(32, 18, 7) +
        '<ellipse cx="0" cy="13" rx="20" ry="14" fill="#F28CA6" stroke="#D86A88" stroke-width="3"/>' +
        '<ellipse cx="-7" cy="13" rx="3.5" ry="5" fill="#B5506A"/><ellipse cx="7" cy="13" rx="3.5" ry="5" fill="#B5506A"/>',
      eyes: eyes2(18, -10, 6, 8),
      mc: '<path d="M-7,34 q7,5 14,0" stroke="#B5506A" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
      mo: '<ellipse cx="0" cy="36" rx="8" ry="6.5" fill="#9E2F3F" stroke="#B5506A" stroke-width="2"/>',
      over: '',
    },
    cow: {
      color: '#6D6D6D', bg: '#E3F6EC', eyeY: -8, mouthY: 34, top: -44, face: 22, hw: 41,
      art:
        both('<path d="M-26,-34 C-36,-44 -36,-58 -26,-62 C-28,-52 -22,-44 -14,-40 Z" fill="#F6E7B8" stroke="#C9B27A" stroke-width="2.5" stroke-linejoin="round"/>' +
             '<ellipse cx="-48" cy="-16" rx="17" ry="9" transform="rotate(-18 -48 -16)" fill="#fff" stroke="#555" stroke-width="3"/>' +
             '<ellipse cx="-48" cy="-16" rx="9" ry="4.5" transform="rotate(-18 -48 -16)" fill="#F7C6B8"/>') +
        '<ellipse cx="0" cy="0" rx="41" ry="45" fill="#fff" stroke="#555" stroke-width="3.5"/>' +
        '<ellipse cx="19" cy="-24" rx="13" ry="11" fill="#3A3A3A"/><ellipse cx="-25" cy="6" rx="7" ry="9" fill="#3A3A3A"/>' +
        '<ellipse cx="0" cy="24" rx="33" ry="20" fill="#F7C6B8" stroke="#D9978A" stroke-width="3"/>' +
        '<ellipse cx="-12" cy="19" rx="4.5" ry="3.5" fill="#B87466"/><ellipse cx="12" cy="19" rx="4.5" ry="3.5" fill="#B87466"/>',
      eyes: eyes2(17, -8, 6, 8),
      mc: '<path d="M-8,33 q8,5 16,0" stroke="#B87466" stroke-width="2.8" fill="none" stroke-linecap="round"/>',
      mo: '<ellipse cx="0" cy="34" rx="10" ry="6" fill="#9E2F3F" stroke="#B87466" stroke-width="2"/>',
      over: '',
    },
    duck: {
      color: '#F59E2E', bg: '#DDE6FF', eyeY: -10, mouthY: 20, top: -44, face: 18, hw: 46,
      art:
        '<path d="M-6,-40 C-14,-56 0,-62 0,-48 C4,-62 18,-56 8,-40 Z" fill="#fff" stroke="#BDBDBD" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="2" r="46" fill="#fff" stroke="#BDBDBD" stroke-width="3.5"/>' + cheeks(30, 10, 7),
      eyes: eyes2(17, -10, 6, 8),
      mc: '<ellipse cx="0" cy="18" rx="27" ry="11" fill="#F59E2E" stroke="#D07A12" stroke-width="3"/>' +
          '<path d="M-22,18 L22,18" stroke="#D07A12" stroke-width="2.5" stroke-linecap="round"/>' +
          '<ellipse cx="-7" cy="13" rx="2.5" ry="1.8" fill="#B5620A"/><ellipse cx="7" cy="13" rx="2.5" ry="1.8" fill="#B5620A"/>',
      mo: '<path d="M-20,16 Q0,38 20,16 Z" fill="#7A1F2B"/>' +
          '<ellipse cx="0" cy="29" rx="23" ry="7.5" fill="#F59E2E" stroke="#D07A12" stroke-width="3"/>' +
          '<ellipse cx="0" cy="12" rx="27" ry="9.5" fill="#F59E2E" stroke="#D07A12" stroke-width="3"/>' +
          '<ellipse cx="-7" cy="9" rx="2.5" ry="1.8" fill="#B5620A"/><ellipse cx="7" cy="9" rx="2.5" ry="1.8" fill="#B5620A"/>',
      over: '',
    },
    frog: {
      color: '#4CAF50', bg: '#FFE3EE', eyeY: -23, mouthY: 22, top: -42, face: 20, hw: 56,
      art:
        '<ellipse cx="0" cy="12" rx="56" ry="38" fill="#6CC24A" stroke="#3F8F2B" stroke-width="3.5"/>' +
        both('<circle cx="-27" cy="-22" r="20" fill="#6CC24A" stroke="#3F8F2B" stroke-width="3.5"/>' +
             '<ellipse cx="-27" cy="-5" rx="17" ry="8" fill="#6CC24A"/>') +
        '<circle cx="-6" cy="6" r="2.2" fill="#2E6B1F"/><circle cx="6" cy="6" r="2.2" fill="#2E6B1F"/>' + cheeks(38, 18, 8),
      eyes: both('<circle cx="-27" cy="-23" r="12.5" fill="#fff"/><circle cx="-25" cy="-22" r="6.5" fill="#2B2B2B"/><circle cx="-23" cy="-25" r="2.2" fill="#fff"/>'),
      mc: '<path d="M-30,16 Q0,36 30,16" stroke="#2E6B1F" stroke-width="3" fill="none" stroke-linecap="round"/>',
      mo: '<path d="M-30,14 Q0,50 30,14 Z" fill="#9E2F3F" stroke="#2E6B1F" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M-10,30 Q0,42 10,30 Z" fill="#F07C8E"/>',
      over: '',
    },
    chick: {
      color: '#F2BE00', bg: '#E3F7F7', eyeY: -6, mouthY: 13, top: -40, face: 12, hw: 44,
      art:
        '<path d="M-4,-38 C-10,-54 4,-58 2,-44 C8,-56 20,-50 10,-37 Z" fill="#FFD93B" stroke="#E0A800" stroke-width="2.5" stroke-linejoin="round"/>' +
        both('<ellipse cx="-45" cy="14" rx="10" ry="16" transform="rotate(25 -45 14)" fill="#FFCB1F" stroke="#E0A800" stroke-width="3"/>') +
        '<circle cx="0" cy="4" r="44" fill="#FFD93B" stroke="#E0A800" stroke-width="3.5"/>' + cheeks(28, 12, 7),
      eyes: eyes2(15, -6, 6, 8),
      mc: '<path d="M-9,8 L9,8 L0,19 Z" fill="#F59E2E" stroke="#D07A12" stroke-width="2.5" stroke-linejoin="round"/>',
      mo: '<path d="M-10,5 L10,5 L0,12 Z" fill="#F59E2E" stroke="#D07A12" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M-6,14 L6,14 L0,23 Z" fill="#F59E2E" stroke="#D07A12" stroke-width="2.5" stroke-linejoin="round"/>',
      over: '',
    },
  };

  function charSVG(id) {
    const c = CH[id];
    return c.art +
      `<g class="eyes">${c.eyes}</g>` +
      `<g class="mc">${c.mc}</g>` +
      `<g class="mo" style="display:none">${c.mo}</g>` +
      c.over;
  }

  /* ---------- 「こえの もちぬし」の しるし ---------- */
  // a = こえを かりている がわ（はなす ひと）の 形の めやす
  const TRAIT = {
    cat(a) {
      const t = a.top, w = a.hw;
      const ear =
        `<path d="M${-w * 0.8},${t + 16} L${-w * 0.66},${t - 26} L${-w * 0.12},${t + 3} Z" fill="#F4A259" stroke="#C97834" stroke-width="3.5" stroke-linejoin="round"/>` +
        `<path d="M${-w * 0.68},${t + 9} L${-w * 0.62},${t - 13} L${-w * 0.32},${t + 4} Z" fill="#FFB3C1"/>`;
      const wh = `<path d="M-22,${a.face - 3} L${-w - 12},${a.face - 12} M-22,${a.face + 4} L${-w - 12},${a.face + 8}" stroke="#7A4A2A" stroke-width="2.8" stroke-linecap="round"/>`;
      return { svg: both(ear) + both(wh), ax: 0, ay: t };
    },
    kettle(a) {
      const t = a.top;
      return {
        svg: `<path d="M-24,${t - 2} C-24,${t - 36} 24,${t - 36} 24,${t - 2}" fill="none" stroke="#2F4858" stroke-width="6" stroke-linecap="round"/>` +
             `<ellipse cx="0" cy="${t - 2}" rx="28" ry="8" fill="#3A8CC4" stroke="#2E78A8" stroke-width="3"/>` +
             `<circle cx="0" cy="${t - 11}" r="7" fill="#2F4858"/>`,
        ax: 0, ay: t, steam: true,
      };
    },
    dog(a) {
      const t = a.top, w = a.hw;
      return {
        svg: both(`<ellipse cx="${-w + 2}" cy="${t + 32}" rx="14" ry="29" transform="rotate(24 ${-w + 2} ${t + 32})" fill="#8B5A3C" stroke="#6B4129" stroke-width="3"/>`),
        ax: 0, ay: t + 10,
      };
    },
    pig(a) {
      const f = a.face;
      return {
        svg: `<ellipse cx="0" cy="${f}" rx="20" ry="14" fill="#F28CA6" stroke="#D86A88" stroke-width="3"/>` +
             `<ellipse cx="-7" cy="${f}" rx="3.5" ry="5" fill="#B5506A"/><ellipse cx="7" cy="${f}" rx="3.5" ry="5" fill="#B5506A"/>`,
        ax: 0, ay: f,
      };
    },
    cow(a) {
      const t = a.top, x = -a.hw * 0.5;
      return {
        svg: both(`<path d="M${x},${t + 8} C${x - 12},${t - 2} ${x - 12},${t - 18} ${x - 2},${t - 26} C${x - 4},${t - 14} ${x + 2},${t - 6} ${x + 13},${t + 2} Z" fill="#F6E7B8" stroke="#C9B27A" stroke-width="2.5" stroke-linejoin="round"/>`),
        ax: 0, ay: t,
      };
    },
    duck(a) {
      const f = a.face + 2;
      return {
        svg: `<ellipse cx="0" cy="${f}" rx="27" ry="10.5" fill="#F59E2E" stroke="#D07A12" stroke-width="3"/>` +
             `<path d="M-21,${f} L21,${f}" stroke="#D07A12" stroke-width="2.5" stroke-linecap="round"/>`,
        ax: 0, ay: f,
      };
    },
    frog(a) {
      const t = a.top, x = -a.hw * 0.42;
      return {
        svg: both(`<circle cx="${x}" cy="${t - 2}" r="16" fill="#6CC24A" stroke="#3F8F2B" stroke-width="3"/>` +
                  `<circle cx="${x}" cy="${t - 3}" r="10" fill="#fff"/><circle cx="${x + 1.5}" cy="${t - 2}" r="5" fill="#2B2B2B"/>`),
        ax: 0, ay: t,
      };
    },
    chick(a) {
      const t = a.top;
      return {
        svg: `<path d="M-30,${t + 6} C-30,${t - 36} 30,${t - 36} 30,${t + 6} L22,${t - 2} L14,${t + 6} L6,${t - 2} L-2,${t + 6} L-10,${t - 2} L-18,${t + 6} L-26,${t - 2} Z" fill="#FFFDF5" stroke="#D9CBB0" stroke-width="3" stroke-linejoin="round"/>` +
             `<path d="M-16,${t - 18} q6,-6 12,-2" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        ax: 0, ay: t,
      };
    },
  };

  function trait(ownerId, speakerDef) { return TRAIT[ownerId](speakerDef); }

  /* ---------- おてほんの て ---------- */
  const HAND =
    '<g transform="rotate(-18)">' +
    '<path d="M-12,10 C-12,-4 12,-4 12,10 L12,52 L30,46 C42,44 50,52 48,62 L46,96 C44,116 30,128 8,128 L-6,128 C-26,128 -38,114 -40,98 L-44,70 C-46,60 -38,54 -30,58 L-12,66 Z" fill="rgba(60,40,20,.18)" transform="translate(6,8)"/>' +
    '<path d="M-12,10 C-12,-4 12,-4 12,10 L12,52 L30,46 C42,44 50,52 48,62 L46,96 C44,116 30,128 8,128 L-6,128 C-26,128 -38,114 -40,98 L-44,70 C-46,60 -38,54 -30,58 L-12,66 Z" fill="#FFE0C4" stroke="#C98F66" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M12,62 L12,80 M29,58 L29,76" stroke="#C98F66" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M-6,6 q6,-5 12,0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '</g>';

  return { CH, charSVG, trait, HAND };
})();
