// 非公開シートの共有方法を選ぶパネル（持ち主だけが公開に切り替えられる）
export default function V2Share({ open, isOwner, onKeep, onPublish, onClose }) {
  return (
    <div className={`dlg${open ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="sharet" aria-hidden={!open}>
      <div className="in">
        <h3 id="sharet">このシートは非公開です</h3>
        <p>共有のしかたを選んでください。URLをコピーしても、閲覧できる人は変わりません。</p>
        <button type="button" className="btn press" onClick={onKeep}>
          非公開のままURLをコピー<small>開けるのは持ち主だけです</small>
        </button>
        {isOwner && (
          <button type="button" className="btn fill press" onClick={onPublish}>
            公開にしてから共有<small>台帳に載り、誰でも照会できるようになります</small>
          </button>
        )}
        <button type="button" className="cancel" onClick={onClose}>やめる</button>
      </div>
    </div>
  );
}
