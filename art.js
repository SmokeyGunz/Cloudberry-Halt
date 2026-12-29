// Cloudberry Halt: pictures. Items and station were modelled for this game and rendered in Blender; portraits were painted for it.
const url = f => window.IMG?.[f] || `img/${f}.webp`;   // IMG is filled in by build.py
const pic = (f, k = '') => `<img src="${url(f)}" alt="" draggable="false" class="${k}">`;
const itemPic = (c, l) => pic(c + l), genPic = (c, g) => pic(['pt_' + c + 1, 'pt_' + c + 2, 'pt_' + c + 3, 'gen_' + c, 'gen2_' + c, 'gen3_' + c][g - 1]), face = k => pic('p_' + k);
