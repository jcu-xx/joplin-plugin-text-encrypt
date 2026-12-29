async function encryptText(text, password) {
	const enc = new TextEncoder();
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
	const key = await crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
		keyMaterial,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt']
	);
	const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(text));
	const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
	combined.set(salt, 0);
	combined.set(iv, salt.length);
	combined.set(new Uint8Array(encrypted), salt.length + iv.length);
	let binary = '';
	for (let i = 0; i < combined.byteLength; i++) binary += String.fromCharCode(combined[i]);
	return '🔒[' + btoa(binary) + ']🔒';
}

async function decryptText(block, password) {
	const clean = block.replace(/^🔒\[/, '').replace(/\]🔒$/, '');
	const binary = atob(clean);
	const combined = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) combined[i] = binary.charCodeAt(i);
	const salt = combined.slice(0, 16);
	const iv = combined.slice(16, 28);
	const data = combined.slice(28);
	const enc = new TextEncoder();
	const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
	const key = await crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
		keyMaterial,
		{ name: 'AES-GCM', length: 256 },
		false,
		['decrypt']
	);
	const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
	return new TextDecoder().decode(decrypted);
}

document.addEventListener('click', async function (e) {
	const id = e.target && e.target.id;
	if (!id) return;

	if (id === 'btnCancel') {
		document.getElementById('actionOut').value = 'cancel';
		document.getElementById('mainForm').submit();
	}

	if (id === 'btnEncrypt') {
		const plainText = document.getElementById('plainIn').value;
		const p1 = document.getElementById('pwd1').value;
		const p2 = document.getElementById('pwd2').value;
		const err = document.getElementById('err');
		if (!p1) { err.textContent = 'Escribe una contraseña.'; return; }
		if (p1 !== p2) { err.textContent = 'Las contraseñas no coinciden.'; return; }
		try {
			const cipher = await encryptText(plainText, p1);
			document.getElementById('cipherOut').value = cipher;
			document.getElementById('actionOut').value = 'encrypted';
			document.getElementById('mainForm').submit();
		} catch (ex) {
			err.textContent = 'Error: ' + ex.message;
		}
	}

	if (id === 'btnDecrypt') {
		const cipherBlock = document.getElementById('cipherIn').value;
		const pwd = document.getElementById('pwd').value;
		const err = document.getElementById('err');
		if (!pwd) { err.textContent = 'Introduce la contraseña.'; return; }
		try {
			const plain = await decryptText(cipherBlock, pwd);
			document.getElementById('plainBox').textContent = plain;
			document.getElementById('plainOut').value = plain;
			document.getElementById('stepPwd').style.display = 'none';
			document.getElementById('stepResult').style.display = 'block';
		} catch (ex) {
			err.textContent = 'Contraseña incorrecta.';
		}
	}

	if (id === 'btnCloseKeep') {
		document.getElementById('actionOut').value = 'close';
		document.getElementById('mainForm').submit();
	}

	if (id === 'btnPermanent') {
		document.getElementById('actionOut').value = 'permanent';
		document.getElementById('mainForm').submit();
	}
});
