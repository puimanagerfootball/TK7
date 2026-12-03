// --- SECTION: SHARE/EXPORT ---
        let html2canvasFlight = null;
        function loadHtml2Canvas() {
            if (typeof window.html2canvas === 'function') return Promise.resolve();
            if (html2canvasFlight) return html2canvasFlight;
            html2canvasFlight = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                const timeout = setTimeout(() => {
                    script.remove();
                    reject(Error('โหลดเครื่องมือสร้างรูปนานเกินไป กรุณาลองอีกครั้ง'));
                }, 15000);
                script.src = 'line-registration/vendor/html2canvas-1.4.1.min.js';
                script.integrity = 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H';
                script.crossOrigin = 'anonymous';
                script.onload = () => { clearTimeout(timeout); resolve(); };
                script.onerror = () => {
                    clearTimeout(timeout);
                    script.remove();
                    reject(Error('โหลดเครื่องมือสร้างรูปไม่สำเร็จ กรุณาลองอีกครั้ง'));
                };
                document.head.appendChild(script);
            }).catch(error => {
                html2canvasFlight = null;
                throw error;
            });
            return html2canvasFlight;
        }

        async function handleExport(elementId, filename, buttonElement) {
            const originalText = buttonElement.innerHTML;
            buttonElement.innerHTML = 'กำลังโหลด...';
            buttonElement.disabled = true;

            try {
                await loadHtml2Canvas();
                await shareElementToLine(elementId, filename, buttonElement);
            } catch (error) {
                console.error("Failed to load html2canvas script:", error);
                alert("เกิดข้อผิดพลาดในการโหลดเครื่องมือแชร์");
            } finally {
                buttonElement.innerHTML = originalText;
                buttonElement.disabled = false;
            }
        }


        function canvasToBlob(canvas, type = 'image/png', quality) {
            return new Promise((resolve, reject) => {
                canvas.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('สร้างไฟล์รูปไม่สำเร็จ'));
                }, type, quality);
            });
        }

        const PITCH_EXPORT_STRIPE =
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect width='48' height='96' fill='%234fa84a'/%3E%3Crect x='48' width='48' height='96' fill='%233d8b37'/%3E%3C/svg%3E\")";

        function prepareCaptureStage(stage) {
            if (!stage) return;
            stage.style.opacity = '1';
            stage.style.zIndex = '1';
            stage.style.left = '0';
            stage.style.top = '0';
            stage.style.right = 'auto';
            stage.style.margin = '0';
            stage.style.boxSizing = 'border-box';
            stage.style.clipPath = 'none';
            stage.style.webkitClipPath = 'none';
            const isLineupExport = stage.classList.contains('lineup-export-card');
            stage.style.overflow = isLineupExport ? 'visible' : 'hidden';
            stage.style.backgroundColor = '#3d8b37';
            stage.style.backgroundImage = PITCH_EXPORT_STRIPE;
            stage.style.backgroundSize = '96px 96px';
            stage.style.backgroundRepeat = 'repeat';
            const grid = stage.querySelector('.export-mode-grid');
            if (grid) {
                grid.style.width = '100%';
                grid.style.margin = '0 auto';
                grid.style.boxSizing = 'border-box';
            }
            stage.querySelectorAll('.pitch').forEach((pitchEl) => {
                pitchEl.style.overflow = 'visible';
                pitchEl.style.background = LINEUP_PITCH_BG;
                pitchEl.style.backgroundColor = LINEUP_PITCH_BG;
                pitchEl.style.backgroundImage = 'none';
                pitchEl.style.boxShadow = 'none';
            });
            stage.querySelectorAll('.team-emblem').forEach((el) => {
                el.style.display = 'flex';
                el.style.alignItems = 'center';
                el.style.justifyContent = 'center';
                el.style.lineHeight = '1';
                el.style.padding = '0 10px 3px';
                el.style.boxSizing = 'border-box';
            });
        }

        function isMobileShareDevice() {
            const ua = navigator.userAgent || '';
            const coarse = typeof window.matchMedia === 'function'
                && window.matchMedia('(pointer: coarse)').matches;
            return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarse && 'ontouchstart' in window);
        }

        function purgeCaptureStages() {
            document.querySelectorAll('body > .capture-stage').forEach((el) => el.remove());
        }

        async function ensurePngBlob(blob) {
            if (!blob) return null;
            if (blob.type === 'image/png') return blob;
            let imgBitmap, canvas;
            try {
                imgBitmap = await createImageBitmap(blob);
                canvas = document.createElement('canvas');
                canvas.width = imgBitmap.width;
                canvas.height = imgBitmap.height;
                canvas.getContext('2d').drawImage(imgBitmap, 0, 0);
                return await canvasToBlob(canvas, 'image/png');
            } catch (err) {
                console.warn('ensurePngBlob failed', err);
                return blob;
            } finally {
                imgBitmap?.close?.();
                if (canvas) { canvas.width = 0; canvas.height = 0; }
            }
        }

        async function shareImageBlob(blob, filename = 'TK7.png', title = 'TK7') {
            // มือถือแชร์ไฟล์ · คอมคัดลอก PNG · ดาวน์โหลดเมื่อเบราว์เซอร์ไม่รองรับ
            purgeCaptureStages();
            const pngBlob = await ensurePngBlob(blob);
            if (!pngBlob) throw Error('ไม่มีรูปให้แชร์');
            if (isMobileShareDevice() && navigator.canShare) {
                try {
                    const file = new File([pngBlob], filename, {type:'image/png'});
                    if (navigator.canShare({files:[file]})) {
                        await navigator.share({files:[file],title});
                        showToast('แชร์แล้ว');
                        return 'shared';
                    }
                } catch (error) {
                    if (error?.name === 'AbortError') { showToast('ยกเลิกการแชร์'); return 'aborted'; }
                }
            }
            if (navigator.clipboard?.write && window.ClipboardItem) {
                try {
                    await navigator.clipboard.write([new ClipboardItem({'image/png':pngBlob})]);
                    showToast('คัดลอกรูปแล้ว — เปิด LINE แล้ววางได้เลย');
                    return 'copied';
                } catch { /* Fall back to a download without retaining the image in app state. */ }
            }
            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            link.download = filename; link.href = url;
            document.body.appendChild(link); link.click(); link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
            showToast('คัดลอกไม่ได้ — ดาวน์โหลดรูปแทน');
            return 'download';
        }

        async function shareElementToLine(elementId, filename, buttonElement) {
            const element = document.getElementById(elementId);
            if (!element || element.innerHTML.includes('no-data-message')) { alert('ไม่มีข้อมูลให้แชร์'); return; }
            const originalText = buttonElement.innerHTML; buttonElement.innerHTML = 'กำลังสร้าง...'; buttonElement.disabled = true;
            const exportWrapper = document.createElement('div');
            exportWrapper.className = 'temp-export-container capture-stage pitch-export-bg';
            exportWrapper.style.left = '0';
            const headerDiv = document.createElement('div'); headerDiv.className = 'export-header';
            let title = '';
            if (elementId === 'schedule-container') title = 'ตารางการแข่งขัน'; else if (elementId === 'scores-container') title = 'ผลการแข่งขัน'; else if (elementId === 'leaderboard-container') title = 'ตารางคะแนน';
            const formattedDate = new Date(currentDateKey + 'T00:00:00').toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
            headerDiv.innerHTML = `<h1>${globalThis.TK7Icons?.html('ball')||''} ${title}</h1><h2>วันที่ ${formattedDate}</h2>`;
            const venueLabel=document.createElement('p');venueLabel.textContent=currentVenue.name;
            const mapLabel=document.createElement('p');mapLabel.className='export-venue-map';mapLabel.textContent=currentVenue.mapUrl;
            headerDiv.append(venueLabel,mapLabel);
            exportWrapper.appendChild(headerDiv);
            const contentClone = element.cloneNode(true);
            contentClone.querySelectorAll('.match-actions, .action-btn, #add-match-btn, .interactive-controls').forEach(el => el.remove());
            contentClone.querySelectorAll('.match-card').forEach(card => card.classList.remove('dragging'));
            const isGridExport = (elementId === 'schedule-container' || elementId === 'scores-container');
            if (isGridExport) {
                contentClone.classList.add('export-mode-grid');
                contentClone.style.width = '100%';
                contentClone.style.margin = '0 auto';
                contentClone.style.boxSizing = 'border-box';
                contentClone.querySelectorAll('.match-card .match-header').forEach(header => {
                    const parts = header.querySelectorAll(':scope > span');
                    if (parts[0]) {
                        const match = parts[0].textContent.match(/^แมตช์(?:ที่)?\s*(\d+)$/);
                        if (match) {
                            const label = document.createElement('span');
                            label.textContent = 'แมตซ์ที่';
                            const number = document.createElement('span');
                            number.className = 'export-match-index';
                            number.textContent = match[1];
                            parts[0].replaceChildren(label, number);
                        }
                    }
                    if (parts[1]) {
                        parts[1].querySelectorAll('.tk7-icon').forEach(icon => icon.remove());
                        parts[1].textContent = parts[1].textContent.trim();
                    }
                });
                const matchCards = contentClone.querySelectorAll('.match-card');
                if (matchCards.length > 0) {
                    const rows = Math.ceil(matchCards.length / 2);
                    contentClone.style.gridTemplateRows = `repeat(${rows}, auto)`;

                }
            }
            exportWrapper.style.width = (elementId === 'leaderboard-container') ? '1100px' : '860px';
            exportWrapper.style.boxSizing = 'border-box';
            exportWrapper.style.overflow = 'hidden';
            exportWrapper.appendChild(contentClone);
            document.body.appendChild(exportWrapper);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            
            try {
                const canvas = await html2canvas(exportWrapper, {
                    backgroundColor: '#3d8b37',
                    useCORS: true,
                    scale: 2.2,
                    logging: false,
                    onclone: (doc) => prepareCaptureStage(doc.querySelector('.capture-stage'))
                });
                if (exportWrapper.parentNode) document.body.removeChild(exportWrapper);
                const blob = await canvasToBlob(canvas, 'image/png');
                if (!blob || blob.size < 500) throw new Error('รูปที่ได้ว่างหรือเล็กเกินไป');
                await shareImageBlob(blob, filename, `TK7 ${title} ${formattedDate}`);
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    showToast('ยกเลิกการแชร์');
                } else {
                    console.error('Share failed:', err);
                    alert('เกิดข้อผิดพลาดในการแชร์รูปภาพ: ' + (err.message || err));
                }
            } finally {
                if (exportWrapper.parentNode) document.body.removeChild(exportWrapper);
                purgeCaptureStages();
                buttonElement.innerHTML = originalText;
                buttonElement.disabled = false;
            }
        }

