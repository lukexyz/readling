// Brackets indicate pictures which must already be in the album.
export const storyPages=[
  ['A [frog] sat on a [log].','on'],
  ['A [cat] hid under a [hat].','under'],
  ['The [dog] had a nap on the [mat].','on'],
  ['A [bug] crept up to a [cup].','beside'],
  ['A [hen] ran past a [pig].','beside'],
  ['The [sun] came up over the [ship].','above'],
  ['A [bee] buzzed by a [flower].','beside'],
  ['A [snail] sat on a [leaf].','on'],
  ['The [fox] crept up to the [barn].','beside'],
  ['A [shell] sat on the [sand].','on'],
  ['The [moon] shone on a [whale].','above'],
  ['A [rabbit] ran past a [carrot].','beside'],
  ['The [bird] sat on a [branch].','on'],
  ['A [cat] had a nap.','single']
].map(([line,scene])=>({line:line.replace(/[\[\]]/g,''),scene,words:[...line.matchAll(/\[([a-z]+)\]/g)].map(m=>m[1])}));

export const albumIntro='I turn the page. There is my word,';
export const question='Which one goes on top?';
export const retry='Read it again. Which one goes on top?';
export const storyRetry='Have another look at the words. Try again.';
export const storyKeyFor=line=>line.toLowerCase().match(/[a-z]+/g).join('-');
