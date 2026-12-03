 document.head.append(el('style',{text:`
  .tk7l-header{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:16px}
  #tk7-line-card .tk7l-dates{display:flex;justify-self:end;max-width:100%;min-width:0;gap:8px;overflow-x:auto;padding:4px;scrollbar-width:thin}
  #tk7-line-card .tk7l-dates:empty{display:none}
  #tk7-line-card .tk7l-dtab{flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:4px 9px;min-height:44px;margin:0;padding:7px 11px;border:1px solid #cfdfd3;border-radius:11px;background:#fff;color:#244b34;font:inherit;text-align:left;cursor:pointer;box-shadow:none}
  #tk7-line-card .tk7l-dtab.on{background:#e3f1e7;border-color:#5b9c6e;color:#174e30}
  .tk7l-dtab b{font-size:14px;font-weight:600}
  .tk7l-dtab small{font-size:11px;line-height:1.3;border-radius:999px;padding:3px 7px;background:#eef1ee;color:#465d4e}
  .tk7l-dtab small.is-open{background:#cfe8d7;color:#14542e}
  #tk7-line-card .tk7l-status:empty{display:none}

  #tk7-line-card{background:#f5faf6!important;border:1px solid #d9e8dc!important;border-radius:22px!important;padding:24px!important;box-shadow:0 12px 28px #183c1812!important}
  .tk7l-sharebar{display:grid;grid-template-columns:1fr auto auto;gap:12px;align-items:center;background:#123d2b;border-radius:16px;padding:20px;color:white}
  .tk7l-sharebar strong{font-size:18px}.tk7l-sharebar p{font-size:12px;color:#c5dacd;margin:5px 0 0}
  #tk7-line-card .tk7l-sharecta{display:block;background:#b9ed83;color:#123d2b;text-decoration:none;border:0;cursor:pointer;font:inherit;border-radius:12px;padding:14px 18px;font-weight:700;text-align:center}
  #tk7-line-card .tk7l-copylink{margin:0;border:1px solid #ffffff40;border-radius:12px;padding:13px;background:transparent;color:white;font:inherit;font-size:13px;cursor:pointer;box-shadow:none}
  #tk7-line-card :focus-visible{outline:3px solid #74b54e;outline-offset:3px}
  @media(max-width:680px){
   .tk7l-sharebar{grid-template-columns:1fr}
   #tk7-line-card{padding:14px!important}
   .tk7l-header{grid-template-columns:minmax(0,1fr);gap:10px;align-items:start}
   #tk7-line-card .tk7l-header h2{justify-content:flex-start;font-size:20px;line-height:1.35}
   #tk7-line-card .tk7l-title-icon{width:30px;height:30px}
   #tk7-line-card .tk7l-title-icon .tk7-icon{width:28px;height:28px;font-size:25px}
   #tk7-line-card .tk7l-dates{justify-self:stretch}
  }

  #tk7-line-card{display:flex;flex-direction:column;gap:12px;text-align:left}
  #tk7-line-card h2{display:flex;align-items:center;gap:9px;margin:0;font-size:clamp(18px,2.4vw,23px);color:#204d32}
  .tk7l-title-icon{display:grid;place-items:center;width:36px;height:36px;flex:none}
  .tk7l-title-icon .tk7-icon{width:34px;height:34px;font-size:26px}
  .tk7l-pill{font-size:13px;font-weight:600;padding:4px 12px;border-radius:999px;background:#dff3e4;color:#1f6b3a;white-space:nowrap}
  .tk7l-pill.off{background:#fff0d4;color:#7a5200}
  .tk7l-pill.none{background:#eceff1;color:#546e7a}
  .tk7l-sum{font-size:15px;line-height:1.6;margin:0;color:#2d4a37}
  .tk7l-sum b{font-weight:600}
  .tk7l-hint{font-size:13px;line-height:1.6;margin:0;color:#5f7466}
  .tk7l-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px;padding-bottom:6px;grid-auto-rows:1fr}
  #tk7-line-card .tk7l-action{display:flex;align-items:center;gap:9px;min-width:0;min-height:48px;margin:0;padding:8px 11px;border:1px solid var(--action-edge);border-radius:12px;background:var(--action-face);color:#fff;box-shadow:inset 0 1px 0 #ffffff38,0 4px 0 var(--action-edge),0 6px 10px #112a2426;font:inherit;font-size:clamp(12px,1.5vw,15px);font-weight:600;line-height:1.25;text-align:left;overflow-wrap:anywhere;cursor:pointer;transition:transform .12s,box-shadow .12s,filter .12s}
  .tk7l-action-icon{display:grid;place-items:center;flex:none;width:32px;height:32px;padding:0;line-height:1;background:none;box-shadow:none}
  .tk7l-action-icon .tk7-icon{width:100%;height:100%;font-size:21px;line-height:1;filter:drop-shadow(0 1px 1px #00180e66)}
  .tk7l-action-label,.tk7l-log-heading{display:inline-flex;align-items:center;gap:5px;line-height:1.25}
  .tk7l-import-sheet .tk7l-sheet-head{justify-content:space-between!important;padding:18px 22px!important;border-bottom:1px solid #dce8de}
  .tk7l-import-date{display:block;margin-top:2px;font-size:13px;color:#476352}
  .tk7l-sheet .tk7l-import-body{padding-top:14px;padding-bottom:10px}
  .tk7l-import-source{display:grid;gap:6px}
  .tk7l-import-source textarea{width:100%;box-sizing:border-box;min-height:112px;resize:vertical;font:inherit}
  .tk7l-import-status{margin:8px 0;color:#476352;font-size:14px}
  .tk7l-import-date-confirm:not([hidden]){display:flex;align-items:center;gap:12px;padding:12px;background:#fff2e5;border-radius:8px;cursor:pointer}
  .tk7l-import-date-confirm input[type="checkbox"]{appearance:auto;flex:0 0 20px;width:20px;height:20px;margin:0;padding:0;box-shadow:none;accent-color:#1f7a43}
  .tk7l-import-date-confirm small{display:block;color:#694b36}
  .tk7l-import-actions{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px 16px max(16px,env(safe-area-inset-bottom));background:#fff;border-top:1px solid #dce8de}
  .tk7l-import-actions .btn{margin:0}
  .tk7l-import-suggestions:not(:empty){display:grid;gap:8px;margin:12px 0}
  .tk7l-import-suggestions label{display:flex;align-items:center;gap:9px;padding:10px;border:1px solid #c9e1d1;border-radius:10px;background:#e9f4ec;color:#174e30;cursor:pointer}
  .tk7l-import-suggestions input{appearance:auto;flex:none;width:20px;height:20px;margin:0;accent-color:#1f7a43}
  .tk7l-import-replace{display:block;color:#80381b;font-size:12px;margin-top:3px}
  .tk7l-import-preview:not(:empty){display:grid;gap:8px;margin:10px 0 14px}
  .tk7l-import-counts{display:flex;flex-wrap:wrap;gap:5px}
  .tk7l-import-count{padding:3px 8px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
  .tk7l-import-count.add{background:#e2f1e6;color:#1b5c33}
  .tk7l-import-count.change{background:#e7eefb;color:#294e7e}
  .tk7l-import-count.delete{background:#fae5e3;color:#952c25}
  .tk7l-import-warning{margin:0;padding:8px 10px;border-radius:8px;background:#fff2e5;color:#80381b;font-size:13px}
  .tk7l-import-preview-head,.tk7l-import-team>div{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px}
  .tk7l-import-teams{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));align-items:start;gap:10px}
  .tk7l-import-team{min-width:0;overflow-wrap:anywhere;border:1px solid #d6e3d8;border-radius:12px;background:#f7faf7}
  .tk7l-import-team>div{padding:8px 12px;background:#e5efe7;border-radius:11px 11px 0 0}
  .tk7l-import-team>div small{color:#476352}
  .tk7l-import-team[data-team="red"]>div{background:#f8e5e3}
  .tk7l-import-team[data-team="blue"]>div,.tk7l-import-team[data-team="navy"]>div{background:#e5ecfa}
  .tk7l-import-team[data-team="black"]>div{background:#e7e9e8}
  .tk7l-import-team[data-team="yellow"]>div,.tk7l-import-team[data-team="orange"]>div{background:#fcf0d7}
  .tk7l-import-team[data-team="pink"]>div,.tk7l-import-team[data-team="purple"]>div{background:#f3e6f6}
  .tk7l-import-names{margin:8px 12px 8px 30px;padding:0;line-height:1.65}
  .tk7l-import-empty{margin:8px 12px;color:#476352}
  .tk7l-import-team details{border-top:1px solid #d6e3d8}
  .tk7l-import-team summary{padding:8px 10px;cursor:pointer}
  .tk7l-import-team-summary{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px 10px}
  .tk7l-import-team ul{margin:0;padding:0 12px 10px 30px;font-size:13px}
  .tk7l-import-team li.delete{color:#952c25}
  .tk7l-sheet.tk7l-join-sheet .tk7l-name-field{grid-template-columns:minmax(0,1fr) 58px 44px;gap:8px}
  .tk7l-sheet .tk7l-name-field .tk7l-quantity{width:100%;min-height:44px;padding:0 4px;border:1px solid #b7d6c2;background:#e9f4ec;color:#174e30;font-weight:600;font-size:16px}
  .tk7l-share{--action-face:#147044;--action-edge:#0b482a;--action-disabled:#416657}
  .tk7l-import{--action-face:#1c57a7;--action-edge:#123975;--action-disabled:#405d80}
  .tk7l-summary-all{--action-face:#076a70;--action-edge:#08464a;--action-disabled:#42646a}
  .tk7l-summary-team{--action-face:#6539a4;--action-edge:#43256d;--action-disabled:#654f7d}
  .tk7l-main{--action-face:#98500c;--action-edge:#653406;--action-disabled:#765338}
  .tk7l-danger{--action-face:#ad292c;--action-edge:#761b20;--action-disabled:#844b50}
  #tk7-line-card .tk7l-action:hover:not(:disabled){filter:brightness(1.07);transform:translateY(-1px);box-shadow:inset 0 1px 0 #ffffff38,0 5px 0 var(--action-edge),0 7px 12px #112a2433}
  #tk7-line-card .tk7l-action:active:not(:disabled){transform:translateY(3px);box-shadow:inset 0 1px 0 #ffffff26,0 1px 0 var(--action-edge)}
  #tk7-line-card .tk7l-action:disabled{opacity:1;background:var(--action-disabled);cursor:not-allowed;box-shadow:0 2px 0 var(--action-edge)}
  @media(prefers-reduced-motion:reduce){#tk7-line-card .tk7l-action{transition:none}}
  @media(max-width:380px){
   #tk7-line-card .tk7l-action{gap:5px;padding-inline:6px}
   .tk7l-action-icon{width:24px;height:24px}
   .tk7l-action-icon .tk7-icon{font-size:17px}
  }
  .tk7l-status{font-size:14px;margin:0;min-height:1.2em;color:#2d4a37}
  .tk7l-status.err{color:#c62828}
  .tk7l-connection[hidden]{display:none}
  .tk7l-connection{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border:1px solid #ebc993;border-radius:10px;background:#fff5e4;color:#653c0a;font-size:14px}
  .tk7l-connection button{border:1px solid #98500c;border-radius:8px;padding:5px 10px;background:#fff;color:#653c0a;font:inherit;cursor:pointer}
  #tk7-line-card details{border-top:1px solid rgba(0,0,0,.08);padding-top:10px}
  #tk7-line-card summary{cursor:pointer;font-weight:600;font-size:14px;color:#2d4a37}
  .tk7l-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
  #tk7-line-card select{font:inherit;font-size:14px;padding:9px;border-radius:10px;border:1px solid rgba(0,0,0,.18);background:#fff;min-width:0;width:100%}
  #tk7-line-card .tk7l-check{display:flex!important;width:100%;gap:10px;align-items:flex-start;justify-content:flex-start;text-align:left;font-size:14px;color:#3d5545;margin-top:10px;line-height:1.5;cursor:pointer}
  #tk7-line-card .tk7l-check input{appearance:auto;-webkit-appearance:checkbox;width:20px!important;height:20px!important;min-width:20px;min-height:0!important;flex:0 0 20px;margin:1px 0 0!important;padding:0!important;accent-color:#1f7a43;box-shadow:none!important}
  #tk7-line-card .tk7l-check span{flex:1;min-width:0}
  /* รายการทีม: ป้ายจำนวนคนจาก LINE + แตะสีเพื่อเปิดป็อปอัพ (การ์ดขนาดเท่ากัน) */
  #page-setup .team-emblem.tk7l-tap{cursor:pointer;position:relative}
  #page-setup .team-toggle{position:relative}
  #page-setup .team-toggle > .tk7l-count{position:absolute;top:-8px;left:10px;z-index:2;background:#fff;color:#1f4d30;font-size:11px;font-weight:700;line-height:1;padding:4px 8px;border-radius:999px;box-shadow:0 1px 4px rgba(0,0,0,.22);pointer-events:none}
  #page-setup .team-toggle > .tk7l-count.full{background:#1f7a43;color:#fff}
  #page-setup .team-toggle.tk7l-has{outline:2px solid rgba(31,122,67,.35);outline-offset:-2px}
  .tk7l-modal{position:fixed;inset:0;background:rgba(10,25,15,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px}
  .tk7l-modal[hidden]{display:none}
  .tk7l-sheet{background:#fff;border-radius:24px;width:min(700px,100%);max-height:90vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);font-family:inherit}
  .tk7l-sheet-head{max-width:none!important;justify-content:flex-start!important;overflow:visible!important;display:flex!important;align-items:center;gap:10px;padding:14px 16px!important;border-radius:18px 18px 0 0!important;width:auto!important;height:auto!important;min-width:0!important;font-size:18px!important;cursor:default!important;box-shadow:none!important;transform:none!important}
  .tk7l-sheet-head strong{flex:1;text-align:left}
  .tk7l-sheet-head .tk7l-count{background:rgba(255,255,255,.9);color:#1f4d30;font-size:13px;padding:3px 10px;border-radius:999px;text-shadow:none}
  .tk7l-x{background:rgba(0,0,0,.18);color:inherit;border:0;width:32px;height:32px;border-radius:50%;font-size:15px;cursor:pointer;min-height:0;padding:0}
  .tk7l-sheet-body{padding:0 22px 24px;color:#1d2b22}
  .tk7l-roster-sheet{background:transparent;border-radius:16px;width:min(528px,100%)}.tk7l-roster-sheet:before{display:none!important}.tk7l-roster-sheet .tk7l-sheet-body{padding:0}.tk7l-selection-tools{padding:12px;background:#fff;border-radius:14px;margin-top:10px}.tk7l-selection-tools[hidden]{display:none}.tk7l-roster-sheet .tk7l-team-notice:not(:empty),.tk7l-roster-sheet details{background:#fff;padding:12px;border-radius:12px}.tk7l-roster-sheet .tk7l-colorgrid{padding:4px}
  .tk7l-joining{align-items:flex-end!important;padding:0!important}.tk7l-sheet.tk7l-join-sheet{position:relative;z-index:2;width:min(560px,100%);max-height:88dvh;border-radius:20px 20px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom));box-shadow:none}.tk7l-sheet.tk7l-join-sheet:before{width:40px;height:4px;margin:8px auto 0;background:#cfd8d2}.tk7l-join-sheet .tk7l-join-head{padding:12px 18px;gap:10px}.tk7l-join-sheet .tk7l-shirt{width:42px;height:42px;border-radius:10px}.tk7l-join-sheet .tk7l-shirt svg{width:34px;height:34px}.tk7l-join-sheet .tk7l-join-heading strong{font-size:19px}.tk7l-join-sheet .tk7l-join-heading small{font-size:13px;margin-top:0}.tk7l-join-sheet .tk7l-x{display:none}.tk7l-join-sheet .tk7l-sheet-body{padding:4px 18px}.tk7l-join-sheet .tk7l-name-fields{gap:8px}.tk7l-join-sheet .tk7l-name-field{grid-template-columns:minmax(0,1fr) 44px;gap:8px}.tk7l-join-sheet .tk7l-name-field input{height:auto;min-height:48px;padding:11px 12px;border:1.5px solid #cfdad2;border-radius:10px;font-size:16px;background:#f8fbf9}.tk7l-join-sheet .tk7l-remove-field{height:auto;min-height:48px;border-radius:10px;font-size:18px;background:#eef3ef}.tk7l-join-sheet .tk7l-add-friend{padding:6px 0;font-size:16px;color:#1f7a43}.tk7l-join-sheet .tk7l-add{background:#1f7a43;font-size:17px;border-radius:12px;padding:13px;margin-top:10px;min-height:0}.tk7l-join-hint{font-size:12px;color:#5d6e63;margin:16px 0 0}.tk7l-cancel-join{width:100%;border:0;border-radius:12px;background:#eef3ef;color:#16241b;font:inherit;padding:12px;margin-top:8px;cursor:pointer}.tk7l-back-card{position:absolute;top:24px;left:50%;transform:translateX(-50%);width:min(528px,calc(100% - 32px));pointer-events:none}.tk7l-back-card .tk7l-sheet{max-height:none;width:100%;box-shadow:none}.tk7l-join-dim{position:absolute;inset:0;background:rgba(0,0,0,.45)}
  .tk7l-sheet:before{content:'';display:block;width:50px;height:5px;border-radius:6px;background:#d1dad5;margin:10px auto 0}
  .tk7l-join-head{display:flex;align-items:center;gap:12px;padding:18px 22px 22px;color:#192d21;text-align:left}.tk7l-shirt{display:grid;place-items:center;width:54px;height:54px;border-radius:13px;flex:none}.tk7l-shirt svg{width:40px;height:40px}.tk7l-join-heading{flex:1;min-width:0}.tk7l-join-heading strong{display:block;font-size:22px;line-height:1.3}.tk7l-join-heading small{display:block;color:#65796d;font-size:14px;margin-top:4px}.tk7l-join-head .tk7l-x{background:#eef4f0;color:#65796d}
  .tk7l-name-fields{display:grid;gap:9px}.tk7l-name-field{display:grid;grid-template-columns:minmax(0,1fr) 56px;gap:10px}.tk7l-name-field input{box-sizing:border-box;width:100%;min-width:0;height:60px;border:1px solid #ceddd3;border-radius:13px;background:#f7faf8;color:#1d2b22;padding:14px;font:inherit;font-size:18px}.tk7l-name-field input:focus{outline:2px solid #238947;outline-offset:1px}.tk7l-remove-field{height:60px;border:0;border-radius:13px;background:#edf3ef;color:#687c6f;font:inherit;font-size:23px;cursor:pointer}.tk7l-add-friend{display:block;border:0;background:transparent;color:#208342;font:inherit;font-size:18px;font-weight:600;padding:14px 3px;cursor:pointer}.tk7l-add-friend[hidden]{display:none}.tk7l-roster-heading{border-top:1px solid #e4ece7;margin-top:22px;padding-top:18px;font-weight:600}
  @media(max-width:600px){.tk7l-modal{align-items:flex-end;padding:8px}.tk7l-sheet{max-height:92dvh;border-radius:24px 24px 16px 16px}.tk7l-join-head{padding:18px 16px}.tk7l-sheet-body{padding:0 16px 20px}.tk7l-join-heading strong{font-size:21px}}
  .tk7l-names{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:2px}
  .tk7l-names li{display:flex;gap:10px;padding:8px 10px;background:#fff;border-radius:10px;font-size:15px}
  .tk7l-names .n{color:#6b7d71;min-width:20px}
  .tk7l-sub{font-weight:600;font-size:14px;margin:4px 0 8px}
  .tk7l-colorgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .tk7l-colorgrid .team-emblem{max-width:none!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;width:auto!important;min-width:0!important;height:auto!important;padding:10px 4px!important;font-size:14px!important;line-height:1.2;cursor:pointer;border:0}
  .tk7l-colorgrid small{font-size:11px;opacity:.85;font-weight:400}
  .tk7l-checklist{display:grid;gap:6px;margin:8px 0 12px}.tk7l-checkrow,.tk7l-select-all{display:flex;align-items:center;gap:10px;padding:10px;background:white;border-radius:10px;cursor:pointer;text-align:left}.tk7l-checkrow input,.tk7l-select-all input{width:20px;height:20px;accent-color:#238947;margin:0}.tk7l-edit-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}.tk7l-edit-btn{font:inherit;font-weight:600;font-size:14px;padding:12px 8px;border:0;border-radius:10px;cursor:pointer;min-height:44px}.tk7l-edit-btn.primary{background:#238947;color:white}.tk7l-edit-btn.danger{background:#fdeaea;color:#b3261e}.tk7l-sheet :disabled{opacity:.5;cursor:default}.tk7l-sheet textarea,.tk7l-sheet select{box-sizing:border-box;width:100%;font:inherit;padding:10px;border:1px solid #c8dacc;border-radius:10px;background:#fff;color:#1d2b22}.tk7l-add{width:100%;margin-top:8px}.tk7l-team-notice{font-size:13px;white-space:pre-line}.tk7l-team-notice:empty{display:none}.tk7l-sheet .tk7l-sub{display:block;margin-top:14px}
  .tk7l-empty{margin:4px 0 6px;color:#5f7466}
  .tk7l-colorbox{display:flex;flex-direction:column;gap:6px}
  .tk7l-colors{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
  #tk7-line-card .tk7l-chip{width:100%!important;max-width:none!important;display:flex!important;justify-content:center;align-items:center;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  @media (max-width:480px){#tk7-line-card .tk7l-chip{font-size:11.5px!important;padding:6px 2px!important}}
  #tk7-line-card .tk7l-log summary{cursor:pointer;font-weight:600;font-size:14px;color:#2d4a37;padding:4px 0}
  .tk7l-loglist{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px;max-height:320px;overflow:auto}
  .tk7l-loglist li{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;background:rgba(255,255,255,.6);border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.4;color:#1d2b22}
  .tk7l-loglist time{color:#6b7d71;font-size:12px;white-space:nowrap}
  .tk7l-loglist .who{font-weight:600}
  .tk7l-loglist .src{font-size:10.5px;font-weight:600;padding:1px 6px;border-radius:999px;background:#06c755;color:#fff;margin-left:6px;vertical-align:1px}
  .tk7l-loglist .src.web{background:#5b7bd5}
  #tk7-line-card .tk7l-more{font:inherit;font-size:13px;margin:8px 0 0;padding:6px 14px;border-radius:999px;border:1px solid rgba(31,122,67,.35);background:#fff;color:#1f4d30;cursor:pointer;min-height:0;box-shadow:none}
  .tk7l-loglist .what{grid-column:2;color:#3d5545;word-break:break-word}
  #tk7-line-card .tk7l-chip{font-size:13px!important;padding:6px 6px!important;min-width:0!important;height:auto!important;border-radius:999px!important;cursor:pointer;box-shadow:none!important;transform:none!important}
  #tk7-line-card .tk7l-chip.off{opacity:.35;filter:grayscale(.6)}
  /* คอม: การ์ด LINE อยู่ล่างสุดของคอลัมน์ขวา (ใต้รูปแบบตาราง + นัดเปิดสนาม) */
  /* คอม: การ์ด LINE กว้างเต็มหน้า ใต้สองคอลัมน์ */
  #setup-content-wrapper > #tk7-line-card{grid-column:1 / -1 !important;margin:8px 0 0}
  #setup-content-wrapper > #tk7-line-card .tk7l-grid{grid-template-columns:2fr 1fr 1fr 1fr}
 `}));

