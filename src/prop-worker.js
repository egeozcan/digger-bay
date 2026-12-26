import { propPixels } from './prop-textures.js'

const pixels = propPixels()
self.postMessage(pixels, [pixels.buffer])
