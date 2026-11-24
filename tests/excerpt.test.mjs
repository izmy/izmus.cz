import test from 'node:test';
import assert from 'node:assert/strict';
import { excerpt } from '../src/lib/excerpt.ts';

test('a leading multiline photo with blank lines does not leak its attributes into the excerpt', () => {
  const body = `import photo from './photo.jpg';

<Image

  src={photo}
  alt={"Photo > description"}
  width={225}
/>

První **textový** odstavec. Zachová se celý, včetně druhé věty.

Druhý odstavec.`;
  assert.equal(excerpt(body), 'První textový odstavec. Zachová se celý, včetně druhé věty.');
});

test('leading Markdown images and inline photos leave the first prose paragraph intact', () => {
  assert.equal(excerpt('<Image src={photo}>\n\nPopisek **fotky**.\n\n</Image>\n\nPrvní odstavec.'), 'První odstavec.');
  assert.equal(excerpt('![Popis](./photo.jpg)\n\nPrvní odstavec.\n\nDruhý odstavec.'), 'První odstavec.');
  assert.equal(excerpt('<Image src={photo} /> První odstavec.'), 'První odstavec.');
  assert.equal(excerpt('![Popis](./photo.jpg) První odstavec.'), 'První odstavec.');
  assert.equal(excerpt('<Image\n\n src={photo}\n/>'), '');
  assert.equal(excerpt(), '');
});
