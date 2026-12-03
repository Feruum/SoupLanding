// At most 80% of the 1.5 MB uncompressed cold-load budget may be spent on
// catalogue data if we also load the custom font families. Above that, use
// the system fonts for the entire visit; content is never omitted or delayed.
const maxDataBytesForWebfonts = 1_200_000

export function shouldLoadCatalogueFonts(expanded: boolean, dataBytes: number) {
  return expanded || dataBytes <= maxDataBytesForWebfonts
}
