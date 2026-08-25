if (jQuery.fn.pagination) {
    jQuery.fn.pagination.defaults.beforePageText = 'Halaman';
    jQuery.fn.pagination.defaults.afterPageText = 'dari {pages}';
    jQuery.fn.pagination.defaults.displayMsg = 'Menampilkan {from} sampai {to} dari {total} data';
}

if (jQuery.fn.datagrid) {
    jQuery.fn.datagrid.defaults.loadMsg = 'Memuat data, mohon tunggu...';
}

if (jQuery.fn.treegrid && jQuery.fn.datagrid) {
    jQuery.fn.treegrid.defaults.loadMsg = jQuery.fn.datagrid.defaults.loadMsg;
}

if (jQuery.messager) {
    jQuery.messager.defaults.ok = 'OK';
    jQuery.messager.defaults.cancel = 'Batal';
}

if (jQuery.fn.validatebox) {
    jQuery.fn.validatebox.defaults.missingMessage = 'Field ini wajib diisi.';
    jQuery.fn.validatebox.defaults.rules.email.message = 'Masukkan alamat email yang valid.';
    jQuery.fn.validatebox.defaults.rules.url.message = 'Masukkan URL yang valid.';
    jQuery.fn.validatebox.defaults.rules.length.message = 'Masukkan nilai antara {0} dan {1}.';
    jQuery.fn.validatebox.defaults.rules.remote.message = 'Silakan perbaiki field ini.';
}

if (jQuery.fn.numberbox) {
    jQuery.fn.numberbox.defaults.missingMessage = 'Field ini wajib diisi.';
}

if (jQuery.fn.combobox) {
    jQuery.fn.combobox.defaults.missingMessage = 'Field ini wajib diisi.';
}

if (jQuery.fn.combotree) {
    jQuery.fn.combotree.defaults.missingMessage = 'Field ini wajib diisi.';
}

if (jQuery.fn.combogrid) {
    jQuery.fn.combogrid.defaults.missingMessage = 'Field ini wajib diisi.';
}

if (jQuery.fn.calendar) {
    jQuery.fn.calendar.defaults.weeks = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];
    jQuery.fn.calendar.defaults.months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
}

if (jQuery.fn.datebox) {
    jQuery.fn.datebox.defaults.currentText = 'Hari Ini';
    jQuery.fn.datebox.defaults.closeText = 'Tutup';
    jQuery.fn.datebox.defaults.okText = 'OK';
    jQuery.fn.datebox.defaults.missingMessage = 'Field ini wajib diisi.';
}

if (jQuery.fn.datetimebox && jQuery.fn.datebox) {
    jQuery.fn.datetimebox.defaults.currentText = jQuery.fn.datebox.defaults.currentText;
    jQuery.fn.datetimebox.defaults.closeText = jQuery.fn.datebox.defaults.closeText;
    jQuery.fn.datetimebox.defaults.okText = jQuery.fn.datebox.defaults.okText;
    jQuery.fn.datetimebox.defaults.missingMessage = jQuery.fn.datebox.defaults.missingMessage;
}
