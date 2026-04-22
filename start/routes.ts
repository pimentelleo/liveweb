import router from '@adonisjs/core/services/router'

const OutagesController = () => import('#controllers/outages_controller')

router.on('/').render('pages/home')
router.get('/relatorio', [OutagesController, 'report'])

router.group(() => {
  router.get('/outages', [OutagesController, 'index'])
  router.get('/outages/export', [OutagesController, 'exportExcel'])
}).prefix('/api')
