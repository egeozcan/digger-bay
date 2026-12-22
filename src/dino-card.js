import { icon } from './icons.js'

// The skeleton on Free Play's picture card.
// `found` lists the pieces already clicked in; `choice` is the missing piece while two mounds wait.
export function dinoCard({ found = [], choice = null }) {
  return icon('<ellipse cx="32" cy="50" rx="26" ry="5" fill="#d3bd96" stroke="none"/>', '0 0 64 58')
}
