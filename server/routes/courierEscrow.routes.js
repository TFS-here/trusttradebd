const express = require('express');
const router = express.Router();
const courierEscrowController = require('../controllers/courierEscrow.controller');

// Public webhook endpoint for Pathao Sandbox
router.post('/pathao-webhook', courierEscrowController.pathaoWebhook);

// Vercel Cron endpoint for escrow auto-release (requires CRON_SECRET)
router.get('/cron/auto-release', courierEscrowController.triggerAutoReleaseCron);

module.exports = router;
