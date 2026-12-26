// Two inks over the colour of the label stock. Each graphic occupies a
// 128px square, with a gutter so the smaller mips don't bleed into it.
export const print = { shipping: 0, harbor: 1, lift: 2, power: 3, gauge: 4, wash: 5, flame: 6, boost: 7 }

export function drawPrints(data, start) {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 512)
    : typeof document !== 'undefined' ? document.createElement('canvas') : null
  if (!canvas) return // Model and physics tests run without a canvas.
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const ink = '#f00', ivory = '#0f0', stock = '#000'
  ctx.fillRect(0, 0, 256, 512)
  const path = (color, d) => {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const dot = (color, x, y, r) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  function label(id, draw) {
    ctx.save()
    ctx.translate(8 + id % 2 * 128, 8 + Math.floor(id / 2) * 128)
    ctx.scale(1.12, 1.12)
    draw()
    ctx.restore()
  }

  label(print.shipping, () => {
    rect(ink, 0, 0, 100, 100)
    rect(stock, 3, 3, 94, 94)
    for (const x of [30, 70]) {
      path(ink, `M${x} 9l-17 26h11v24h12V35h11Z`)
    }
    rect(ink, 11, 62, 78, 4)
    for (const x of [11, 15, 23, 28, 32, 38, 45, 50, 55, 59, 66, 75, 79, 85]) {
      rect(ink, x, 73, 1.4 + (x % 3), 16)
    }
  })
  label(print.harbor, () => {
    dot(ink, 50, 50, 49)
    dot(ivory, 50, 50, 43)
    dot(stock, 50, 50, 38)
    dot(ivory, 53, 38, 17)
    path(ink, 'M12 47Q19 37 36 45T66 45T88 45Q94 64 77 79Q49 103 20 74Z')
    for (const y of [51, 65]) path(ivory, `M21 ${y}q7 -5 19 1t24 0q9 -5 15 -2v7q-8 -2 -15 3t-24 0q-10 -6 -19 -1Z`)
  })
  label(print.lift, () => {
    rect(ink, 0, 0, 100, 100)
    rect(stock, 4, 4, 92, 92)
    path(ink, 'M45 10H55V26H67L57 43H43L33 26H45ZM44 47H56V55A19 19 0 1 1 28 72L36 66Q42 83 52 76Q62 67 44 61Z')
    for (const x of [10, 78]) path(ink, `M${x} 45l6 -11 6 11h-4v18h-4V45Z`)
  })
  label(print.power, () => {
    path(ink, 'M50 2L100 92H0Z')
    path(stock, 'M50 16L89 85H11Z')
    path(ink, 'M50 33H64L51 53H60L38 80L46 59H37Z')
  })
  label(print.gauge, () => {
    for (let i = 0; i <= 40; i++) {
      ctx.save()
      ctx.translate(50, 50)
      ctx.rotate(Math.PI * (i * 1.5 / 40 - 0.75))
      rect(ink, i % 5 ? -0.6 : -1.5, -46, i % 5 ? 1.2 : 3, i % 5 ? 5 : 10)
      ctx.restore()
    }
    path(ink, 'M36 58H64L71 81H29ZM38 58A12 12 0 1 1 62 58H56A6 6 0 1 0 44 58Z')
    path(ivory, 'M43 63H57V67H52V76H48V67H43Z')
  })
  label(print.wash, () => {
    dot(ink, 50, 50, 50)
    dot(ivory, 50, 50, 46)
    dot(stock, 50, 50, 42)
    path(ivory, 'M47 13C43 29 24 42 24 58A23 23 0 0 0 70 58C70 43 53 29 47 13Z')
    path(stock, 'M33 53Q33 69 50 72C36 77 26 63 33 53Z')
    for (const [x, y, r] of [[68, 32, 7], [79, 48, 4], [23, 37, 4]]) {
      dot(ivory, x, y, r)
      dot(stock, x, y, r * 0.56)
    }
  })
  label(print.flame, () => {
    path(ivory, 'M50 0L95 14V47Q93 78 50 100Q7 78 5 47V14Z')
    path(ink, 'M50 6L89 18V47Q87 75 50 93Q13 75 11 47V18Z')
    path(stock, 'M45 15Q61 25 65 45L72 34C95 93 9 97 29 39Q32 47 38 47Q50 32 45 15Z')
    path(ivory, 'M51 46C52 54 63 59 59 69A10 10 0 1 1 40 63Z')
  })
  label(print.boost, () => {
    for (const x of [3, 35, 67]) path(ivory, `M${x} 4h16l15 46 -15 46h-16l15 -46Z`)
  })

  const pixels = ctx.getImageData(0, 0, 256, 512).data
  for (let i = 0, j = start; i < pixels.length; i += 4) {
    data[j++] = pixels[i]
    data[j++] = pixels[i + 1]
  }
}
