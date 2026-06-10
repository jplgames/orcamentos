
(function () {
    const config = window.AtechConfig || {};
    const webhookUrl = config.N8N_WEBHOOK_URL || '';
    const requestTimeout = config.REQUEST_TIMEOUT_MS || 15000;

    function buildPayload(form) {
        const formData = new FormData(form);
        const dados = Object.fromEntries(formData.entries());

        return {
            origem: 'Site A-Tech',
            tipo_orcamento: form.dataset.deviceType || dados.tipo || 'Não informado',
            enviado_em: new Date().toISOString(),
            dados
        };
    }

    function setStatus(form, message, type) {
        const status = form.querySelector('.form-status');
        if (!status) return;

        status.textContent = message;
        status.className = `form-status ${type || ''}`.trim();
    }

    function setLoading(form, isLoading) {
        const button = form.querySelector('button[type="submit"]');
        if (!button) return;

        button.disabled = isLoading;
        button.textContent = isLoading
            ? 'Enviando...'
            : 'Enviar Orçamento';
    }

    async function sendToN8n(form) {
        if (!webhookUrl || webhookUrl.includes('seu-n8n.com')) {
            throw new Error(
                'Configure a URL do webhook no arquivo js/config.js antes de enviar.'
            );
        }

        console.log('Tentando enviar para:', webhookUrl);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), requestTimeout);

        try {
            const response = await fetch(webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(buildPayload(form)),
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error(
                    `O n8n respondeu com erro ${response.status}: ${response.statusText}`
                );
            }
        } finally {
            clearTimeout(timeout);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();

        const form = event.currentTarget;

        setStatus(form, '', '');
        setLoading(form, true);

        sendToN8n(form)
            .then(() => {
                form.reset();

                setStatus(
                    form,
                    'Orçamento enviado com sucesso! Em breve você receberá a mensagem no WhatsApp.',
                    'success'
                );
            })
            .catch((error) => {
                let message = error.message;

                if (error.name === 'AbortError') {
                    message = 'Tempo de envio esgotado. Verifique o n8n e tente novamente.';
                } else if (error instanceof TypeError && message === 'Failed to fetch') {
                    message = 'Erro de conexão ou CORS. Verifique se o n8n está rodando e com CORS configurado.';
                }

                console.error('Erro detalhado ao enviar para o n8n:', error);
                setStatus(form, message, 'error');
            })
            .finally(() => {
                setLoading(form, false);
            });
    }

    document.querySelectorAll('.budget-form').forEach((form) => {
        form.addEventListener('submit', handleSubmit);
    });
})();