declare const joplin: any;
const ToolbarButtonLocation = {
	EditorToolbar: 'editorToolbar',
};

async function deriveAesKey(password: string, salt: Uint8Array, usage: KeyUsage): Promise<CryptoKey> {
	const enc = new TextEncoder();
	const keyMaterial = await crypto.subtle.importKey(
		'raw',
		enc.encode(password),
		'PBKDF2',
		false,
		['deriveKey']
	);
	return crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' },
		keyMaterial,
		{ name: 'AES-GCM', length: 256 },
		false,
		[usage]
	);
}

async function encryptText(text: string, password: string): Promise<string> {
	const enc = new TextEncoder();
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const key = await deriveAesKey(password, salt, 'encrypt');
	const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(text));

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

async function decryptText(block: string, password: string): Promise<string> {
	const clean = block.replace(/^🔒\[/, '').replace(/\]🔒$/, '');
	const binary = atob(clean);
	const combined = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		combined[i] = binary.charCodeAt(i);
	}

	const salt = combined.slice(0, 16);
	const iv = combined.slice(16, 28);
	const data = combined.slice(28);

	const key = await deriveAesKey(password, salt, 'decrypt');
	const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
	return new TextDecoder().decode(decrypted);
}

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

joplin.plugins.register({
	onStart: async function () {
		const dialog = await joplin.views.dialogs.create('textEncryptDialog');

		await joplin.commands.register({
			name: 'toggleTextEncrypt',
			label: 'Cifrar / Descifrar texto',
			iconName: 'fas fa-lock',
			execute: async () => {
				const selectedText: string = await joplin.commands.execute('selectedText');

				if (selectedText && selectedText.trim().length > 0) {
					if (selectedText.startsWith('🔒[') && selectedText.endsWith(']🔒')) {
						await runDecrypt(dialog, selectedText, true);
					} else {
						await runEncrypt(dialog, selectedText);
					}
				} else {
					const note = await joplin.workspace.selectedNote();
					if (!note) return;

					const body: string = note.body || '';
					const regex = /🔒\[([A-Za-z0-9+/=]+)\]🔒/g;
					const matches = [...body.matchAll(regex)];

					if (matches.length === 0) {
						await showAlert(dialog, '🔒 Cifrado', 'Selecciona el texto que quieres cifrar o toca sobre un bloque 🔒[...]🔒 ya cifrado.');
						return;
					}

					let targetMatch = matches[0][0];
					if (matches.length > 1) {
						try {
							const cursor = await joplin.commands.execute('editor.execCommand', { name: 'getCursor' });
							if (cursor && typeof cursor.line === 'number') {
								const lines = body.split('\n');
								const lineMatch = (lines[cursor.line] || '').match(/🔒\[([A-Za-z0-9+/=]+)\]🔒/);
								if (lineMatch) targetMatch = lineMatch[0];
							}
						} catch (e) {}
					}

					await runDecrypt(dialog, targetMatch, false);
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

async function showAlert(dialog: string, title: string, message: string) {
	await joplin.views.dialogs.setButtons(dialog, [{ id: 'ok', title: 'Aceptar' }]);
	await joplin.views.dialogs.setHtml(
		dialog,
		`<div style="font-family:sans-serif;padding:12px;">
			<h3 style="margin-top:0;">${title}</h3>
			<p>${escapeHtml(message)}</p>
		</div>`
	);
	await joplin.views.dialogs.open(dialog);
}

async function runEncrypt(dialog: string, plainText: string, errorMsg: string = '') {
	await joplin.views.dialogs.setButtons(dialog, [
		{ id: 'ok', title: 'Cifrar' },
		{ id: 'cancel', title: 'Cancelar' },
	]);

	await joplin.views.dialogs.setHtml(
		dialog,
		`<form name="encryptForm" style="font-family:sans-serif;padding:10px;">
			<h3 style="margin-top:0;">🔒 Cifrar selección (AES-256)</h3>
			${errorMsg ? `<p style="color:#e53935;font-weight:bold;margin:4px 0 8px;">${escapeHtml(errorMsg)}</p>` : ''}
			<input name="pwd1" type="password" placeholder="Contraseña" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border-radius:6px;border:1px solid #888;font-size:16px;" />
			<input name="pwd2" type="password" placeholder="Repite la contraseña" style="width:100%;box-sizing:border-box;padding:10px;border-radius:6px;border:1px solid #888;font-size:16px;" />
		</form>`
	);

	const res = await joplin.views.dialogs.open(dialog);
	if (!res || res.id !== 'ok') return;

	const form = res.formData && res.formData.encryptForm;
	const p1 = (form && form.pwd1) || '';
	const p2 = (form && form.pwd2) || '';

	if (!p1) {
		await runEncrypt(dialog, plainText, 'Escribe una contraseña.');
		return;
	}
	if (p1 !== p2) {
		await runEncrypt(dialog, plainText, 'Las contraseñas no coinciden.');
		return;
	}

	const cipherBlock = await encryptText(plainText, p1);
	await joplin.commands.execute('replaceSelection', cipherBlock);
}

async function runDecrypt(dialog: string, cipherBlock: string, wasSelected: boolean, errorMsg: string = '') {
	await joplin.views.dialogs.setButtons(dialog, [
		{ id: 'ok', title: 'Descifrar' },
		{ id: 'cancel', title: 'Cancelar' },
	]);

	await joplin.views.dialogs.setHtml(
		dialog,
		`<form name="decryptForm" style="font-family:sans-serif;padding:10px;">
			<h3 style="margin-top:0;">🔓 Descifrar contenido</h3>
			${errorMsg ? `<p style="color:#e53935;font-weight:bold;margin:4px 0 8px;">${escapeHtml(errorMsg)}</p>` : ''}
			<input name="pwd" type="password" placeholder="Contraseña" style="width:100%;box-sizing:border-box;padding:10px;border-radius:6px;border:1px solid #888;font-size:16px;" />
		</form>`
	);

	const res = await joplin.views.dialogs.open(dialog);
	if (!res || res.id !== 'ok') return;

	const form = res.formData && res.formData.decryptForm;
	const pwd = (form && form.pwd) || '';

	if (!pwd) {
		await runDecrypt(dialog, cipherBlock, wasSelected, 'Introduce la contraseña.');
		return;
	}

	let plainText = '';
	try {
		plainText = await decryptText(cipherBlock, pwd);
	} catch (e) {
		await runDecrypt(dialog, cipherBlock, wasSelected, 'Contraseña incorrecta.');
		return;
	}

	// Mostrar resultado en ventana emergente con opción de descodificar permanentemente
	await joplin.views.dialogs.setButtons(dialog, [
		{ id: 'close', title: 'Cerrar (mantener cifrado)' },
		{ id: 'permanent', title: 'Descodificar permanentemente' },
	]);

	await joplin.views.dialogs.setHtml(
		dialog,
		`<div style="font-family:sans-serif;padding:10px;">
			<h3 style="margin-top:0;">🔓 Texto descifrado</h3>
			<div style="padding:12px;border-radius:6px;background:rgba(128,128,128,0.15);border:1px solid #888;font-family:monospace;font-size:16px;word-break:break-all;user-select:all;">${escapeHtml(plainText)}</div>
		</div>`
	);

	const resultRes = await joplin.views.dialogs.open(dialog);
	if (resultRes && resultRes.id === 'permanent') {
		if (wasSelected) {
			await joplin.commands.execute('replaceSelection', plainText);
		} else {
			const note = await joplin.workspace.selectedNote();
			if (note && note.body) {
				const newBody = note.body.replace(cipherBlock, plainText);
				await joplin.data.put(['notes', note.id], null, { body: newBody });
			}
		}
	}
}
