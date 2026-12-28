// 共有。 開いたときの絵を 1 枚撮り、端末の共有・X への投稿・画像の保存・URL のコピーに使う。
// X の投稿の画面へは画像を渡せないので、画像をコピーしてから投稿の画面を開き、貼り付けてもらう。
import {el} from './dock.js';

const SHARE_TEXT = 'TTY-X TYPE-02 を自分の色にしてみた';
const SHARE_TAGS = 'TTYX,自作キーボード';
const FILE_NAME = 'ttyx-type02.png';
const TOAST_MS = 2600;

let toastTimer = 0;
function toast(root, text) {
  const t = root.querySelector('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, TOAST_MS);
}

const intent = (url) => `https://x.com/intent/post?${new URLSearchParams({text: SHARE_TEXT, url, hashtags: SHARE_TAGS})}`;

async function copyImage(blob) {
  try {
    await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
    return true;
  } catch {
    return false;
  }
}

export function bindShare(root, {choice, snapshot}) {
  const $ = (s) => root.querySelector(s);
  let shot = null;
  const file = () => new File([shot], FILE_NAME, {type: 'image/png'});
  const close = () => { $('#share').hidden = true; };
  $('#open-share').onclick = async () => {
    await choice.save();
    shot = await snapshot();
    $('#share-preview').src = URL.createObjectURL(shot);
    $('#share-native').hidden = !navigator.canShare?.({files: [file()]});
    $('#share').hidden = false;
  };
  $('#close-share').onclick = close;
  $('#share').onclick = (e) => { if (e.target.id === 'share') close(); };
  $('#share-native').onclick = () => navigator.share({files: [file()], text: SHARE_TEXT, url: location.href}).catch(() => {});
  $('#share-x').onclick = async () => {
    // コピーはページに焦点があるうちに始め、投稿の画面はすぐ開く（待ってから開くとポップアップとして止められ、
    // 先に空のタブを開くと焦点が移ってコピーが止まる）
    const copying = copyImage(shot);
    open(intent(location.href), '_blank', 'noopener');
    const copied = await copying;
    toast(root, copied ? '画像をコピーしました。投稿の欄に貼り付けてください（⌘V・Ctrl+V）' : '画像を保存して、投稿に添えてください');
  };
  $('#save-image').onclick = () => {
    el('a', {href: URL.createObjectURL(shot), download: FILE_NAME}).click();
    toast(root, '画像を保存しました');
  };
  $('#copy-url').onclick = async () => {
    await navigator.clipboard.writeText(location.href);
    toast(root, 'URL をコピーしました');
  };
}
