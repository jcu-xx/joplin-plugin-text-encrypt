declare const joplin: any;
const ToolbarButtonLocation = {
	EditorToolbar: 'editorToolbar',
};

joplin.plugins.register({
	onStart: async function () {
		const dialog = await joplin.views.dialogs.create('textEncryptDialog');
		await joplin.views.dialogs.setButtons(dialog, []);

		await joplin.commands.register({
			name: 'toggleTextEncrypt',
			label: 'Cifrar / Descifrar texto',
			iconName: 'fas fa-lock',
			execute: async () => {
				const selectedText: string = await joplin.commands.execute('selectedText');

				if (selectedText && selectedText.trim().length > 0) {
					if (selectedText.startsWith('🔒[') && selectedText.endsWith(']🔒')) {
						await openDecryptDialog(dialog, selectedText, true);
					} else {
						await openEncryptDialog(dialog, selectedText);
					}
				} else {
					const note = await joplin.workspace.selectedNote();
					if (!note) return;

					const body: string = note.body || '';
					const regex = /🔒\[([A-Za-z0-9+/=]+)\]🔒/g;
					const matches = [...body.matchAll(regex)];

					if (matches.length === 0) {
						await showInfoDialog(
							dialog,
							'Selecciona primero el texto que quieres cifrar, o toca sobre un bloque 🔒[...]🔒 ya cifrado.'
						);
						return;
					}

					let targetMatch = matches[0][0];
					if (matches.length > 1) {
						try {
							const cursor = await joplin.commands.execute('editor.execCommand', {
								name: 'getCursor',
							});
							if (cursor && typeof cursor.line === 'number') {
								const lines = body.split('\n');
								const currentLine = lines[cursor.line] || '';
								const lineMatch = currentLine.match(/🔒\[([A-Za-z0-9+/=]+)\]🔒/);
								if (lineMatch) {
									targetMatch = lineMatch[0];
								}
							}
						} catch (e) {}
					}

					await openDecryptDialog(dialog, targetMatch, false);
				}
			},
		});

		await joplin.views.toolbarButtons.create(
			'btnToggleTextEncrypt',
			'toggleTextEncrypt',
			ToolbarButtonLocation.EditorToolbar
		);
	},
});

async function showInfoDialog(dialog: string, message: string) {
	await joplin.views.dialogs.setHtml(
		dialog,
		`
		<form name="infoForm" style="font-family: sans-serif; padding: 12px; color: var(--joplin-color);">
			<h3 style="margin-top: 0;">🔒 Cifrado de texto</h3>
			<p style="line-height: 1.4;">${message}</p>
			<div style="margin-top: 16px; text-align: right;">
				<button type="submit" style="padding: 10px 18px; border: none; border-radius: 6px; background: #2d6cdf; color: white; font-weight: bold; font-size: 15px;">Entendido</button>
			</div>
		</form>
		`
	);

	await joplin.views.dialogs.open(dialog);
}
ventListener('click', async function() {
const pwd = document.getElementById('pwd').value;
const err = document.getElementById('err');
if (!pwd) {
err.textContent = 'Introduce la contraseña.';
return;
}
try {
decryptedPlain = await decryptText(cipherBlock, pwd);
document.getElementById('plainBox').textContent = decryptedPlain;
document.getElementById('stepPwd').style.display = 'none';
document.getElementById('stepResult').style.display = 'block';
} catch (e) {
err.textContent = 'Contraseña incorrecta o bloque dañado.';
}
});
document.getElementById('btnCloseKeep').addEventListener('click', function() {
webviewApi.postMessage({ action: 'close' });
});
document.getElementById('btnPermanent').addEventListener('click', function() {
webviewApi.postMessage({ action: 'permanent', plain: decryptedPlain });
});

`
);
joplin.views.dialogs.onMessage(dialog, async (msg: any) => {
if (msg.action === 'permanent' && typeof msg.plain === 'string') {
if (wasSelected) {
await joplin.commands.execute('replaceSelection', msg.plain);
} else {
const note = await joplin.workspace.selectedNote();
if (note && note.body) {
const newBody = note.body.replace(cipherBlock, msg.plain);
await joplin.data.put(['notes', note.id], null, { body: newBody });
}
}
}
await joplin.views.dialogs.close(dialog);
});
await joplin.views.dialogs.open(dialog);
}
async function openEncryptDialog(dialog: string, plainText: string) {
	const safeJsonText = JSON.stringify(plainText);

	await joplin.views.dialogs.setHtml(
		dialog,
		`
		<form id="encryptForm" name="encryptForm" style="font-family: sans-serif; padding: 10px; color: var(--joplin-color);">
			<h3 style="margin-top: 0;">🔒 Cifrar selección (AES-256)</h3>
			<p style="font-size: 13px; opacity: 0.85;">Introduce una contraseña para bloquear este texto:</p>
			
			<input id="pwd1" type="password" placeholder="Contraseña" style="width: 100%; box-sizing: border-box; padding: 10px; margin-bottom: 10px; border-radius: 6px; border: 1px solid #888; font-size: 16px;" />
			<input id="pwd2" type="password" placeholder="Repite la contraseña" style="width: 100%; box-sizing: border-box; padding: 10px; margin-bottom: 8px; border-radius: 6px; border: 1px solid #888; font-size: 16px;" />
			<input id="cipherOut" name="cipherOut" type="hidden" value="" />
			<input id="actionOut" name="actionOut" type="hidden" value="cancel" />
			
			<div id="err" style="color: #e53935; font-size: 13px; min-height: 18px; margin-bottom: 10px;"></div>

			<div style="display: flex; gap: 10px; justify-content: flex-end;">
				<button id="btnCancel" type="button" style="padding: 10px 14px; border: 1px solid #888; border-radius: 6px; background: transparent; color: inherit; font-size: 15px;">Cancelar</button>
				<button id="btnEncrypt" type="button" style="padding: 10px 16px; border: none; border-radius: 6px; background: #2e7d32; color: white; font-weight: bold; font-size: 15px;">Cifrar</button>
			</div>
		</form>

		<script>
			const plainText = ${safeJsonText};

			async function encryptText(text, password) {
				const enc = new TextEncoder();
				const salt = crypto.getRandomValues(new Uint8Array(16));
				const iv = crypto.getRandomValues(new Uint8Array(12));

				const keyMaterial = await crypto.subtle.importKey(
					'raw',
					enc.encode(password),
					'PBKDF2',
					false,
					['deriveKey']
				);

				const key = await crypto.subtle.deriveKey(
					{ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
					keyMaterial,
					{ name: 'AES-GCM', length: 256 },
					false,
					['encrypt']
				);

				const encrypted = await crypto.subtle.encrypt(
					{ name: 'AES-GCM', iv: iv },
					key,
					enc.encode(text)
				);

				const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
				combined.set(salt, 0);
				combined.set(iv, salt.length);
				combined.set(new Uint8Array(encrypted), salt.length + iv.length);

				let binary = '';
				for (let i = 0; i < combined.byteLength; i++) {
					binary += String.fromCharCode(combined[i]);
				}
				return '🔒[' + btoa(binary) + ']🔒';
			}

			document.getElementById('btnCancel').addEventListener('click', function() {
				document.getElementById('actionOut').value = 'cancel';
				document.getElementById('encryptForm').submit();
			});

			document.getElementById('btnEncrypt').addEventListener('click', async function() {
				const p1 = document.getElementById('pwd1').value;
				const p2 = document.getElementById('pwd2').value;
				const err = document.getElementById('err');

				if (!p1) {
					err.textContent = 'Escribe una contraseña.';
					return;
				}
				if (p1 !== p2) {
					err.textContent = 'Las contraseñas no coinciden.';
					return;
				}

				try {
					const cipherBlock = await encryptText(plainText, p1);
					document.getElementById('cipherOut').value = cipherBlock;
					document.getElementById('actionOut').value = 'encrypted';
					document.getElementById('encryptForm').submit();
				} catch (e) {
					err.textContent = 'Error al cifrar: ' + e.message;
				}
			});
		</script>
		`
	);

	const res = await joplin.views.dialogs.open(dialog);
	const formData = res && res.formData && res.formData.encryptForm;
	if (formData && formData.actionOut === 'encrypted' && formData.cipherOut) {
		await joplin.commands.execute('replaceSelection', formData.cipherOut);
	}
}
async function openDecryptDialog(dialog: string, cipherBlock: string, wasSelected: boolean) {
	const safeCipherBlock = JSON.stringify(cipherBlock);

	await joplin.views.dialogs.setHtml(
		dialog,
		`
		<form id="decryptForm" name="decryptForm" style="font-family: sans-serif; padding: 10px; color: var(--joplin-color);">
			<h3 style="margin-top: 0;">🔓 Descifrar contenido</h3>
			<input id="plainOut" name="plainOut" type="hidden" value="" />
			<input id="actionOut" name="actionOut" type="hidden" value="close" />
			
			<div id="stepPwd">
				<p style="font-size: 13px; opacity: 0.85;">Introduce la contraseña para ver el contenido:</p>
				<input id="pwd" type="password" placeholder="Contraseña" style="width: 100%; box-sizing: border-box; padding: 10px; margin-bottom: 8px; border-radius: 6px; border: 1px solid #888; font-size: 16px;" />
				<div id="err" style="color: #e53935; font-size: 13px; min-height: 18px; margin-bottom: 10px;"></div>
				<div style="display: flex; gap: 10px; justify-content: flex-end;">
					<button id="btnCancel" type="button" style="padding: 10px 14px; border: 1px solid #888; border-radius: 6px; background: transparent; color: inherit; font-size: 15px;">Cancelar</button>
					<button id="btnDecrypt" type="button" style="padding: 10px 16px; border: none; border-radius: 6px; background: #2d6cdf; color: white; font-weight: bold; font-size: 15px;">Ver texto</button>
				</div>
			</div>

			<div id="stepResult" style="display: none;">
				<p style="font-size: 13px; opacity: 0.85; margin-bottom: 6px;">Texto descifrado:</p>
				<div id="plainBox" style="padding: 12px; border-radius: 6px; background: rgba(128,128,128,0.15); border: 1px solid #888; font-family: monospace; font-size: 15px; word-break: break-all; user-select: all; margin-bottom: 14px;"></div>
				
				<div style="display: flex; flex-direction: column; gap: 8px;">
					<button id="btnCloseKeep" type="button" style="padding: 10px; border: none; border-radius: 6px; background: #2d6cdf; color: white; font-weight: bold; font-size: 15px;">Cerrar (mantener cifrado)</button>
					<button id="btnPermanent" type="button" style="padding: 10px; border: 1px solid #d32f2f; border-radius: 6px; background: transparent; color: #e53935; font-weight: bold; font-size: 14px;">Descodificar permanentemente en la nota</button>
				</div>
			</div>
		</form>

		<script>
			const cipherBlock = ${safeCipherBlock};
			let decryptedPlain = '';

			async function decryptText(block, password) {
				const base64 = block.replace(/^🔒\\[/, '').replace(/\\]🔒$/, '');
				const binary = atob(base64);
				const combined = new Uint8Array(binary.length);
				for (let i = 0; i < binary.length; i++) {
					combined[i] = binary.charCodeAt(i);
				}

				const salt = combined.slice(0, 16);
				const iv = combined.slice(16, 28);
				const data = combined.slice(28);

				const enc = new TextEncoder();
				const keyMaterial = await crypto.subtle.importKey(
					'raw',
					enc.encode(password),
					'PBKDF2',
					false,
					['deriveKey']
				);

				const key = await crypto.subtle.deriveKey(
					{ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
					keyMaterial,
					{ name: 'AES-GCM', length: 256 },
					false,
					['decrypt']
				);

				const decrypted = await crypto.subtle.decrypt(
					{ name: 'AES-GCM', iv: iv },
					key,
					data
				);

				return new TextDecoder().decode(decrypted);
			}

			document.getElementById('btnCancel').addEventListener('click', function() {
				document.getElementById('actionOut').value = 'close';
				document.getElementById('decryptForm').submit();
			});

			document.getElementById('btnDecrypt').addEventListener('click', async function() {
				const pwd = document.getElementById('pwd').value;
				const err = document.getElementById('err');
				if (!pwd) {
					err.textContent = 'Introduce la contraseña.';
					return;
				}
				try {
					decryptedPlain = await decryptText(cipherBlock, pwd);
					document.getElementById('plainBox').textContent = decryptedPlain;
					document.getElementById('stepPwd').style.display = 'none';
					document.getElementById('stepResult').style.display = 'block';
				} catch (e) {
					err.textContent = 'Contraseña incorrecta o bloque dañado.';
				}
			});

			document.getElementById('btnCloseKeep').addEventListener('click', function() {
				document.getElementById('actionOut').value = 'close';
				document.getElementById('decryptForm').submit();
			});

			document.getElementById('btnPermanent').addEventListener('click', function() {
				document.getElementById('plainOut').value = decryptedPlain;
				document.getElementById('actionOut').value = 'permanent';
				document.getElementById('decryptForm').submit();
			});
		</script>
		`
	);

	const res = await joplin.views.dialogs.open(dialog);
	const formData = res && res.formData && res.formData.decryptForm;
	if (formData && formData.actionOut === 'permanent' && typeof formData.plainOut === 'string') {
		if (wasSelected) {
			await joplin.commands.execute('replaceSelection', formData.plainOut);
		} else {
			const note = await joplin.workspace.selectedNote();
			if (note && note.body) {
				const newBody = note.body.replace(cipherBlock, formData.plainOut);
				await joplin.data.put(['notes', note.id], null, { body: newBody });
			}
		}
	}
}
