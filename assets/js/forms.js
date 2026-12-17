/* Shared validation, spam protection, loading, error, and real submission delivery for Visit & Contact forms. */
(() => {
  const PAGE_LOAD_TS = Date.now();

  function ensureStatusEl(form, id, isError) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('p');
      el.id = id;
      form.insertAdjacentElement('afterend', el);
    }
    el.className = isError
      ? 'hidden rounded-sm bg-red-50 border border-red-200 px-3.5 py-2.5 font-body text-body-sm text-error mt-2'
      : 'hidden rounded-sm bg-surface-alt border border-border-subtle px-3.5 py-2.5 font-body text-body-sm text-secondary mt-2';
    el.setAttribute('role', isError ? 'alert' : 'status');
    el.setAttribute('aria-live', 'polite');
    return el;
  }

  function addHoneypot(form) {
    if (form.querySelector('input[name="_gotcha"]')) return;
    const hp = document.createElement('input');
    hp.type = 'text';
    hp.name = '_gotcha';
    hp.tabIndex = -1;
    hp.autocomplete = 'off';
    hp.setAttribute('aria-hidden', 'true');
    hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
    form.appendChild(hp);
  }

  function validate(fields, formType) {
    const digits = fields.phone.replace(/\D/g, '');
    if (fields.name.length < 2) return 'Please enter your full name (at least 2 characters).';
    if (digits.length < 10 || digits.length > 13) return 'Please enter a valid 10-digit phone or WhatsApp number.';
    if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) return 'Please enter a valid email address.';
    if (formType === 'contact' && fields.message.length < 5) return 'Please write a short message (at least 5 characters).';
    return null;
  }

  function wireForm(form, opts) {
    if (!form || form.dataset.pgWired) return;
    form.dataset.pgWired = '1';
    form.removeAttribute('onsubmit');
    addHoneypot(form);

    const submitBtn = form.querySelector('button[type="submit"]');
    const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    const successEl = ensureStatusEl(form, opts.successId, false);
    const errorEl = ensureStatusEl(form, opts.errorId, true);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      successEl.classList.add('hidden');
      errorEl.classList.add('hidden');

      const hp = form.querySelector('input[name="_gotcha"]');
      const fields = opts.readFields();
      const validationErr = validate(fields, opts.formType);
      if (validationErr) {
        errorEl.textContent = validationErr;
        errorEl.classList.remove('hidden');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
        submitBtn.textContent = 'Sending...';
      }

      try {
        const res = await fetch('/api/submit', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            formType: opts.formType,
            name: fields.name,
            phone: fields.phone,
            email: fields.email || '',
            branch: fields.branch,
            wing: fields.wing,
            room: fields.room || '',
            message: fields.message || '',
            page: window.location.pathname,
            _gotcha: hp ? hp.value : '',
            _ts: PAGE_LOAD_TS
          })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `Could not deliver your request (status ${res.status}).`);
        }

        successEl.textContent = opts.successText;
        successEl.classList.remove('hidden');
        form.reset();
      } catch (err) {
        errorEl.textContent = (err && err.message) ? err.message : 'Network error while sending. Please try again.';
        errorEl.classList.remove('hidden');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
          submitBtn.innerHTML = origBtnHtml;
        }
      }
    });
  }

  function initForms() {
    const visitForm = document.querySelector('#visit-modal form');
    if (visitForm) {
      wireForm(visitForm, {
        formType: 'visit',
        successId: 'visit-success',
        errorId: 'visit-error',
        successText: 'Visit request sent! Our branch coordinator will reach out shortly.',
        readFields: () => ({
          name: (document.getElementById('visit-name')?.value || '').trim(),
          phone: (document.getElementById('visit-phone')?.value || '').trim(),
          branch: (document.getElementById('visit-city')?.value || '').trim(),
          wing: (document.getElementById('visit-wing')?.value || '').trim()
        })
      });
    }

    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
      wireForm(contactForm, {
        formType: 'contact',
        successId: 'contact-success',
        errorId: 'contact-error',
        successText: 'Inquiry sent! Our branch coordinator will get back to you shortly.',
        readFields: () => ({
          name: (document.getElementById('contact-name')?.value || '').trim(),
          phone: (document.getElementById('contact-phone')?.value || '').trim(),
          email: (document.getElementById('contact-email')?.value || '').trim(),
          branch: (document.getElementById('contact-branch')?.value || '').trim(),
          wing: (document.getElementById('contact-wing')?.value || '').trim(),
          room: (document.getElementById('contact-room')?.value || '').trim(),
          message: (document.getElementById('contact-message')?.value || '').trim()
        })
      });
    }

    // Keyboard Escape closes visit modal
    document.addEventListener('keydown', (e) => {
      const modal = document.getElementById('visit-modal');
      if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
        if (typeof window.closeVisitModal === 'function') window.closeVisitModal();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initForms);
  else initForms();
})();
