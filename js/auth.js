/* ===================== Acesso: tela de senha simples (não é autenticação de verdade — só afasta quem não tem a senha) ===================== */
const SENHA_ACESSO = 'GilCap760*';
const CHAVE_AUTENTICADO = 'capatazAutenticado_v1';

(function () {
  if (localStorage.getItem(CHAVE_AUTENTICADO) === '1') return;

  document.addEventListener('DOMContentLoaded', () => {
    const app = document.getElementById('app');
    if (app) app.style.display = 'none';

    const tela = document.createElement('div');
    tela.id = 'telaLogin';
    tela.innerHTML = `
      <div class="login-box">
        <div class="login-icone">🐄</div>
        <h1>Capataz</h1>
        <p class="hint">Acesso restrito — digite a senha para entrar.</p>
        <input type="password" id="loginSenha" placeholder="Senha" autocomplete="current-password"/>
        <button type="button" id="btnLoginEntrar" class="btn btn-primary">Entrar</button>
        <p id="loginErro" class="hint" style="color:var(--red-600, #c0392b);display:none;">Senha incorreta.</p>
      </div>`;
    document.body.appendChild(tela);

    const campo = document.getElementById('loginSenha');
    const erro = document.getElementById('loginErro');
    const entrar = () => {
      if (campo.value === SENHA_ACESSO) {
        localStorage.setItem(CHAVE_AUTENTICADO, '1');
        location.reload();
      } else {
        erro.style.display = 'block';
        campo.value = '';
        campo.focus();
      }
    };
    document.getElementById('btnLoginEntrar').addEventListener('click', entrar);
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrar(); });
    campo.focus();
  });
})();
