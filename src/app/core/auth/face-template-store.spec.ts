import { beforeEach, describe, expect, it } from 'vitest';
import { FaceTemplateStore } from './face-template-store';

describe('FaceTemplateStore', () => {
  let store: FaceTemplateStore;

  beforeEach(() => {
    localStorage.clear();
    store = new FaceTemplateStore();
  });

  it('has nothing saved at the start', () => {
    expect(store.read('uid-1')).toBeNull();
  });

  it('saves the template per user and keeps users apart', () => {
    store.save('uid-1', [0.1, 0.2]);
    store.save('uid-2', [0.9]);

    expect(store.read('uid-1')).toEqual([0.1, 0.2]);
    expect(store.read('uid-2')).toEqual([0.9]);
  });

  it('removes only the template of that user', () => {
    store.save('uid-1', [0.1]);
    store.save('uid-2', [0.2]);

    store.remove('uid-1');

    expect(store.read('uid-1')).toBeNull();
    expect(store.read('uid-2')).toEqual([0.2]);
  });

  it.each([['not json'], ['"text"'], ['[]'], ['["a","b"]'], ['{"a":1}']])('ignores broken or edited storage: %s', (text) => {
    localStorage.setItem('smart-event.face-template.uid-1', text);

    expect(store.read('uid-1')).toBeNull();
  });
});
